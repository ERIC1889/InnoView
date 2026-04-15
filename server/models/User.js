const pool = require("../config/db");

class User {
  static async create(userData) {
    const { email, password_hash, name, job, student_id, major } = userData;
    const [result] = await pool.query(
      "INSERT INTO users (email, password_hash, name, job, student_id, major) VALUES (?, ?, ?, ?, ?, ?)",
      [email, password_hash, name, job, student_id, major]
    );
    return result.insertId;
  }

  static async findByEmail(email) {
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);
    return rows[0];
  }

  static async findById(id) {
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
    return rows[0];
  }

  static async update(id, updateData) {
    const { name, job, student_id, major } = updateData;
    const [result] = await pool.query(
      "UPDATE users SET name = ?, job = ?, student_id = ?, major = ? WHERE id = ?",
      [name, job, student_id, major, id]
    );
    return result.affectedRows > 0;
  }

  static async delete(id) {
    const [result] = await pool.query("DELETE FROM users WHERE id = ?", [id]);
    return result.affectedRows > 0;
  }

  static async getAll() {
    const [rows] = await pool.query(
      "SELECT id, email, name, job, student_id, major, created_at FROM users"
    );
    return rows;
  }
}

module.exports = User;
