const { getSql, ensureTables, getMemberFromReq } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    const member = getMemberFromReq(req);
    if (!member) {
      return res.status(401).json({ error: '請先登入會員' });
    }

    const sql = getSql();
    await ensureTables(sql);

    if (req.method === 'GET') {
      const pets = await sql`
        SELECT id, name, species, size, note, created_at
        FROM pets
        WHERE member_id = ${member.id}
        ORDER BY created_at DESC
      `;
      return res.status(200).json({ pets });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const name = (body.name || '').trim();
      const species = (body.species || '').trim();
      const size = (body.size || '').trim();
      const note = (body.note || '').trim();

      if (!name || !species || !size) {
        return res.status(400).json({ error: '請填寫毛孩名字、種類與體型' });
      }

      const rows = await sql`
        INSERT INTO pets (member_id, name, species, size, note)
        VALUES (${member.id}, ${name}, ${species}, ${size}, ${note})
        RETURNING id, name, species, size, note, created_at
      `;
      return res.status(201).json({ pet: rows[0] });
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query.id);
      if (!id) {
        return res.status(400).json({ error: '缺少毛孩編號' });
      }
      const deleted = await sql`
        DELETE FROM pets
        WHERE id = ${id} AND member_id = ${member.id}
        RETURNING id
      `;
      if (deleted.length === 0) {
        return res.status(404).json({ error: '找不到這筆毛孩資料' });
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Pets API error:', err);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
};
