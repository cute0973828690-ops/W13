const {
  getSql,
  ensureTables,
  hashPassword,
  verifyPassword,
  getMemberFromReq,
  setSessionCookie,
  clearSessionCookie,
} = require('./_db');

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const member = getMemberFromReq(req);
      return res.status(200).json({ member: member || null });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { action, email, password, name } = body;

    if (action === 'logout') {
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: '請填寫 Email 與密碼' });
    }

    const sql = getSql();
    await ensureTables(sql);

    if (action === 'register') {
      const cleanName = (name || '').trim() || cleanEmail.split('@')[0];
      if (password.length < 4) {
        return res.status(400).json({ error: '密碼至少需要 4 個字元' });
      }
      const existing = await sql`SELECT id FROM members WHERE email = ${cleanEmail}`;
      if (existing.length > 0) {
        return res.status(409).json({ error: '這個 Email 已經註冊過了' });
      }
      const passwordHash = hashPassword(password);
      const rows = await sql`
        INSERT INTO members (email, name, password_hash)
        VALUES (${cleanEmail}, ${cleanName}, ${passwordHash})
        RETURNING id, email, name
      `;
      const member = rows[0];
      setSessionCookie(res, member);
      return res.status(201).json({ member });
    }

    if (action === 'login') {
      const rows = await sql`
        SELECT id, email, name, password_hash
        FROM members
        WHERE email = ${cleanEmail}
      `;
      if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        return res.status(401).json({ error: 'Email 或密碼錯誤' });
      }
      const member = { id: rows[0].id, email: rows[0].email, name: rows[0].name };
      setSessionCookie(res, member);
      return res.status(200).json({ member });
    }

    return res.status(400).json({ error: '不支援的操作' });
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
};
