import { Pool } from "pg";
import bcrypt from "bcryptjs";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function query(text: string, params?: unknown[]) {
  const res = await pool.query(text, params);
  return res;
}

// ─── Users ────────────────────────────────────────────────────────────────────
export async function getUserByEmail(email: string) {
  const res = await query("SELECT * FROM users WHERE email = $1", [email]);
  return res.rows[0] || null;
}

export async function getUserById(id: string) {
  const res = await query("SELECT * FROM users WHERE id = $1", [id]);
  return res.rows[0] || null;
}

export async function createUser(data: {
  name: string; email: string; password: string; role?: string;
  category: string; academic_degree: string; institution: string;
  affiliation_type: string; thematic_axis?: string;
}) {
  const hash = await bcrypt.hash(data.password, 10);
  const res = await query(
    `INSERT INTO users (name, email, password_hash, role, category, academic_degree, institution, affiliation_type, thematic_axis)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [data.name, data.email, hash, data.role || "participant",
     data.category, data.academic_degree, data.institution,
     data.affiliation_type, data.thematic_axis || null]
  );
  return res.rows[0];
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function getAllUsers(status?: string, role?: string) {
  let q = `SELECT id, name, email, role, category, academic_degree, institution,
    affiliation_type, thematic_axis, status, biometric_enabled, created_at FROM users WHERE 1=1`;
  const params: unknown[] = [];
  if (status) { params.push(status); q += ` AND status = $${params.length}`; }
  if (role) { params.push(role); q += ` AND role = $${params.length}`; }
  q += " ORDER BY created_at DESC";
  const res = await query(q, params);
  return res.rows;
}

export async function updateUserStatus(id: string, status: string) {
  const res = await query(
    "UPDATE users SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *",
    [status, id]
  );
  return res.rows[0];
}

export async function updateUserRole(id: string, role: string) {
  const res = await query(
    "UPDATE users SET role=$1, updated_at=NOW() WHERE id=$2 RETURNING *",
    [role, id]
  );
  return res.rows[0];
}

export async function getParticipantStats() {
  const res = await query(`
    SELECT category, affiliation_type, COUNT(*) as count
    FROM users WHERE status='approved' AND role='participant'
    GROUP BY category, affiliation_type
  `);
  return res.rows;
}

export async function enableBiometric(userId: string, enabled: boolean) {
  await query("UPDATE users SET biometric_enabled=$1 WHERE id=$2", [enabled, userId]);
}

// ─── Submissions ──────────────────────────────────────────────────────────────
export async function getSubmissions(userId?: string) {
  let q = `SELECT s.*, u.name as user_name, u.email as user_email,
    u.category as user_category, u.institution as user_institution
    FROM submissions s JOIN users u ON s.user_id=u.id`;
  const params: unknown[] = [];
  if (userId) { params.push(userId); q += ` WHERE s.user_id=$1`; }
  q += " ORDER BY s.created_at DESC";
  const res = await query(q, params);
  return res.rows;
}

export async function createSubmission(data: {
  user_id: string; title: string; abstract: string;
  keywords: string; thematic_axis: string;
}) {
  const res = await query(
    `INSERT INTO submissions (user_id, title, abstract, keywords, thematic_axis)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [data.user_id, data.title, data.abstract, data.keywords, data.thematic_axis]
  );
  return res.rows[0];
}

export async function updateSubmission(id: string, data: Record<string, unknown>) {
  const keys = Object.keys(data);
  if (keys.length === 0) return null;
  const fields = keys.map((k, i) => `${k}=$${i + 2}`).join(", ");
  const values = Object.values(data);
  const res = await query(
    `UPDATE submissions SET ${fields}, updated_at=NOW() WHERE id=$1 RETURNING *`,
    [id, ...values]
  );
  return res.rows[0];
}

export async function getSubmissionById(id: string) {
  const res = await query("SELECT * FROM submissions WHERE id=$1", [id]);
  return res.rows[0] || null;
}

// ─── Programs ─────────────────────────────────────────────────────────────────
export async function getPrograms() {
  const programs = (await query("SELECT * FROM programs ORDER BY program_date ASC, created_at DESC")).rows;
  for (const p of programs) {
    p.items = (await query(
      "SELECT * FROM program_items WHERE program_id=$1 ORDER BY item_order ASC, created_at ASC",
      [p.id]
    )).rows;
  }
  return programs;
}

export async function createProgram(data: { title: string; description?: string; program_date: string }) {
  const res = await query(
    "INSERT INTO programs (title, description, program_date) VALUES ($1,$2,$3) RETURNING *",
    [data.title, data.description || null, data.program_date]
  );
  return res.rows[0];
}

export async function updateProgram(id: string, data: Record<string, unknown>) {
  const keys = Object.keys(data);
  if (keys.length === 0) return null;
  const fields = keys.map((k, i) => `${k}=$${i + 2}`).join(", ");
  const res = await query(
    `UPDATE programs SET ${fields}, updated_at=NOW() WHERE id=$1 RETURNING *`,
    [id, ...Object.values(data)]
  );
  return res.rows[0];
}

export async function deleteProgram(id: string) {
  await query("DELETE FROM programs WHERE id=$1", [id]);
}

export async function createProgramItem(data: {
  program_id: string; title: string; speaker?: string;
  item_time: string; item_order?: number;
}) {
  const res = await query(
    `INSERT INTO program_items (program_id, title, speaker, item_time, item_order)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [data.program_id, data.title, data.speaker || null, data.item_time, data.item_order || 0]
  );
  return res.rows[0];
}

export async function updateProgramItem(id: string, data: Record<string, unknown>) {
  const keys = Object.keys(data);
  if (keys.length === 0) return null;
  const fields = keys.map((k, i) => `${k}=$${i + 2}`).join(", ");
  const res = await query(
    `UPDATE program_items SET ${fields} WHERE id=$1 RETURNING *`,
    [id, ...Object.values(data)]
  );
  return res.rows[0];
}

export async function deleteProgramItem(id: string) {
  await query("DELETE FROM program_items WHERE id=$1", [id]);
}

// ─── Check-ins ────────────────────────────────────────────────────────────────
export async function createCheckIn(userId: string, checkedInBy: string) {
  const existing = await query("SELECT id FROM check_ins WHERE user_id=$1", [userId]);
  if (existing.rows.length > 0) {
    return { already: true, checkIn: existing.rows[0] };
  }
  const res = await query(
    "INSERT INTO check_ins (user_id, checked_in_by) VALUES ($1,$2) RETURNING *",
    [userId, checkedInBy]
  );
  return { already: false, checkIn: res.rows[0] };
}

export async function getCheckIns() {
  const res = await query(`
    SELECT c.*, u.name as user_name, u.category as user_category, u.institution
    FROM check_ins c JOIN users u ON c.user_id=u.id
    ORDER BY c.checked_in_at DESC
  `);
  return res.rows;
}

export async function getUserCheckIn(userId: string) {
  const res = await query("SELECT * FROM check_ins WHERE user_id=$1", [userId]);
  return res.rows[0] || null;
}

// ─── Notifications ────────────────────────────────────────────────────────────
export async function createNotification(data: {
  user_id: string; title: string; message: string; type?: string;
}) {
  const res = await query(
    "INSERT INTO notifications (user_id, title, message, type) VALUES ($1,$2,$3,$4) RETURNING *",
    [data.user_id, data.title, data.message, data.type || "info"]
  );
  return res.rows[0];
}

export async function getUserNotifications(userId: string) {
  const res = await query(
    "SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",
    [userId]
  );
  return res.rows;
}

export async function markNotificationRead(id: string) {
  await query("UPDATE notifications SET read=TRUE WHERE id=$1", [id]);
}

export async function markAllNotificationsRead(userId: string) {
  await query("UPDATE notifications SET read=TRUE WHERE user_id=$1", [userId]);
}

// ─── Init ─────────────────────────────────────────────────────────────────────
export async function initAdminUser() {
  const existing = await getUserByEmail("admin@csa2026.ao");
  if (!existing) {
    await createUser({
      name: "Super Administrador",
      email: "admin@csa2026.ao",
      password: "Admin@2026",
      role: "admin",
      category: "outros",
      academic_degree: "Doutor",
      institution: "URNM",
      affiliation_type: "URNM",
    });
    await query("UPDATE users SET status='approved' WHERE email='admin@csa2026.ao'");
    console.log("Admin criado: admin@csa2026.ao / Admin@2026");
  }
}
