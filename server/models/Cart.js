const { pool } = require('../config/database');

class Cart {
  // Add item to cart
  static async addItem(sessionId, productId, quantity = 1) {
    const updateQuery = `
      UPDATE shopping_carts
      SET quantity = quantity + $1, updated_at = NOW()
      WHERE session_id = $2 AND product_id = $3
      RETURNING *
    `;
    const updated = await pool.query(updateQuery, [quantity, sessionId, productId]);

    if (updated.rows[0]) {
      return updated.rows[0];
    }

    const insertQuery = `
      INSERT INTO shopping_carts (session_id, product_id, quantity)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    const inserted = await pool.query(insertQuery, [sessionId, productId, quantity]);
    return inserted.rows[0];
  }

  // Get cart items
  static async getItems(sessionId) {
    const query = `
      SELECT sc.id, sc.product_id, sc.quantity, p.name, p.price, p.sale_price, p.is_on_sale, p.image_url, p.stock_quantity
      FROM shopping_carts sc
      JOIN products p ON sc.product_id = p.id
      WHERE sc.session_id = $1
      ORDER BY sc.created_at DESC
    `;

    const result = await pool.query(query, [sessionId]);
    return result.rows;
  }

  // Update cart item quantity
  static async updateQuantity(sessionId, productId, quantity) {
    if (quantity <= 0) {
      return this.removeItem(sessionId, productId);
    }

    const query = `
      UPDATE shopping_carts
      SET quantity = $1, updated_at = NOW()
      WHERE session_id = $2 AND product_id = $3
      RETURNING *
    `;

    const result = await pool.query(query, [quantity, sessionId, productId]);
    return result.rows[0];
  }

  // Remove item from cart
  static async removeItem(sessionId, productId) {
    const query = 'DELETE FROM shopping_carts WHERE session_id = $1 AND product_id = $2';
    await pool.query(query, [sessionId, productId]);
  }

  // Clear cart
  static async clear(sessionId) {
    const query = 'DELETE FROM shopping_carts WHERE session_id = $1';
    await pool.query(query, [sessionId]);
  }

  // Get cart total
  static async getTotal(sessionId) {
    const query = `
      SELECT SUM((CASE WHEN p.is_on_sale THEN p.sale_price ELSE p.price END) * sc.quantity) as total
      FROM shopping_carts sc
      JOIN products p ON sc.product_id = p.id
      WHERE sc.session_id = $1
    `;

    const result = await pool.query(query, [sessionId]);
    return result.rows[0].total || 0;
  }
}

module.exports = Cart;
