require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { neon } = require('@neondatabase/serverless');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Neon DB connection
const sql = neon(process.env.DATABASE_URL);

// ─── DB INIT ─────────────────────────────────────────────────────────────────
async function initDB() {
  await sql`
    CREATE TABLE IF NOT EXISTS members (
      id        SERIAL PRIMARY KEY,
      name      VARCHAR(100) NOT NULL,
      age       INTEGER NOT NULL,
      gender    VARCHAR(10) NOT NULL,
      guardian  VARCHAR(100) NOT NULL,
      phone     VARCHAR(20) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS attendance (
      id         SERIAL PRIMARY KEY,
      member_id  INTEGER REFERENCES members(id) ON DELETE CASCADE,
      date       DATE NOT NULL,
      present    BOOLEAN DEFAULT FALSE,
      UNIQUE(member_id, date)
    )
  `;

  console.log('✅ Database tables ready');
}

// ─── MEMBERS ROUTES ───────────────────────────────────────────────────────────

// GET all members
app.get('/api/members', async (req, res) => {
  try {
    const members = await sql`SELECT * FROM members ORDER BY name ASC`;
    res.json(members);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch members' });
  }
});

// POST add new member
app.post('/api/members', async (req, res) => {
  const { name, age, gender, guardian, phone } = req.body;
  if (!name || !age || !gender) {
  return res.status(400).json({ error: 'Name, age and gender are required' });
  }
  try {
    const [member] = await sql`
      INSERT INTO members (name, age, gender, guardian, phone)
      VALUES (${name}, ${age}, ${gender}, ${guardian}, ${phone})
      RETURNING *
    `;
    res.status(201).json(member);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// DELETE a member
app.delete('/api/members/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await sql`DELETE FROM members WHERE id = ${id}`;
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete member' });
  }
});

// ─── ATTENDANCE ROUTES ────────────────────────────────────────────────────────

// GET attendance history for a member
app.get('/api/attendance/member/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const records = await sql`
      SELECT date, present FROM attendance
      WHERE member_id = ${id}
      ORDER BY date DESC
      LIMIT 10
    `;
    res.json(records);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch member attendance' });
  }
});

// GET attendance for a specific date
app.get('/api/attendance/:date', async (req, res) => {
  const { date } = req.params;
  try {
    const records = await sql`
      SELECT member_id, present FROM attendance WHERE date = ${date}
    `;
    res.json(records);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

// POST mark/update attendance
app.post('/api/attendance', async (req, res) => {
  const { member_id, date, present } = req.body;
  try {
    await sql`
      INSERT INTO attendance (member_id, date, present)
      VALUES (${member_id}, ${date}, ${present})
      ON CONFLICT (member_id, date)
      DO UPDATE SET present = ${present}
    `;
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
});

// ─── STATS ROUTE ──────────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
  try {
    const [totals] = await sql`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE gender = 'Male') AS males,
        COUNT(*) FILTER (WHERE gender = 'Female') AS females
      FROM members
    `;
    res.json(totals);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// GET top attenders for a month
app.get('/api/attendance/aggregate/members/:year/:month', async (req, res) => {
  const { year, month } = req.params;
  try {
    const records = await sql`
      SELECT member_id, COUNT(*) FILTER (WHERE present = true) AS present_count
      FROM attendance
      WHERE EXTRACT(YEAR FROM date) = ${year}
        AND EXTRACT(MONTH FROM date) = ${month}
      GROUP BY member_id
      ORDER BY present_count DESC
    `;
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch top attenders' });
  }
});

// GET top attenders for a year
app.get('/api/attendance/aggregate/members/:year', async (req, res) => {
  const { year } = req.params;
  try {
    const records = await sql`
      SELECT member_id, COUNT(*) FILTER (WHERE present = true) AS present_count
      FROM attendance
      WHERE EXTRACT(YEAR FROM date) = ${year}
      GROUP BY member_id
      ORDER BY present_count DESC
    `;
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch top attenders' });
  }
});

// GET monthly attendance aggregate
app.get('/api/attendance/aggregate/:year/:month', async (req, res) => {
  const { year, month } = req.params;
  try {
    const records = await sql`
      SELECT
        a.date,
        COUNT(*) FILTER (WHERE a.present = true) AS present_count,
        COUNT(*) AS total_count
      FROM attendance a
      WHERE EXTRACT(YEAR FROM a.date) = ${year}
        AND EXTRACT(MONTH FROM a.date) = ${month}
      GROUP BY a.date
      ORDER BY a.date ASC
    `;
    res.json(records);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch aggregate' });
  }
});

// GET yearly attendance aggregate
app.get('/api/attendance/aggregate/:year', async (req, res) => {
  const { year } = req.params;
  try {
    const records = await sql`
      SELECT
        TO_CHAR(a.date, 'Mon') AS month_name,
        EXTRACT(MONTH FROM a.date) AS month_num,
        COUNT(*) FILTER (WHERE a.present = true) AS present_count,
        COUNT(*) AS total_count,
        COUNT(DISTINCT a.date) AS session_count
      FROM attendance a
      WHERE EXTRACT(YEAR FROM a.date) = ${year}
      GROUP BY month_name, month_num
      ORDER BY month_num ASC
    `;
    res.json(records);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch yearly aggregate' });
  }
});

// update a member
app.put('/api/members/:id', async (req, res) => {
  const { id } = req.params;
  const { name, age, gender, guardian, phone } = req.body;
  if (isNaN(age) || age < 1 || age > 18) {
  return res.status(400).json({ error: 'Age must be between 1 and 18' });
}
  try {
    const [member] = await sql`
      UPDATE members
      SET name = ${name}, age = ${age}, gender = ${gender},
          guardian = ${guardian || null}, phone = ${phone || null}
      WHERE id = ${id}
      RETURNING *
    `;
    res.json(member);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update member' });
  }
});

// Keep Neon connection warm
setInterval(async () => {
  try { await sql`SELECT 1`; } catch(_) {}
}, 4 * 60 * 1000); // every 4 minutes

// ─── START ────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 QFC Sunday School running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('❌ Database init failed:', err);
  process.exit(1);
});