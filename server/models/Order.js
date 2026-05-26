const { pool } = require('../config/database');
const Product = require('./Product');

class Order {
  // Create new order
  static async create(orderData) {
    const {
      order_number,
      customer_name,
      customer_email,
      customer_phone,
      shipping_address,
      city,
      postal_code,
      shipping_cost,
      total_price,
      payment_method,
    } = orderData;

    const query = `
      INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, shipping_address, city, postal_code, shipping_cost, total_price, payment_method)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const result = await pool.query(query, [
      order_number,
      customer_name,
      customer_email,
      customer_phone,
      shipping_address,
      city,
      postal_code,
      shipping_cost,
      total_price,
      payment_method,
    ]);

    return result.rows[0];
  }

  // Add item to order
  static async addItem(orderId, productId, quantity, price) {
    const query = `
      INSERT INTO order_items (order_id, product_id, quantity, price)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;

    const result = await pool.query(query, [orderId, productId, quantity, price]);
    return result.rows[0];
  }

  // Get order by ID
  static async getById(id) {
    const query = 'SELECT * FROM orders WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  // Get order by order_number
  static async getByOrderNumber(orderNumber) {
    const query = 'SELECT * FROM orders WHERE order_number = $1';
    const result = await pool.query(query, [orderNumber]);
    return result.rows[0];
  }

  // Get all orders
  static async getAll(limit = 50, offset = 0) {
    const query = 'SELECT * FROM orders ORDER BY created_at DESC LIMIT $1 OFFSET $2';
    const result = await pool.query(query, [limit, offset]);
    return result.rows;
  }

  // Get order items
  static async getItems(orderId) {
    const query = `
      SELECT oi.*, p.name, p.image_url
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = $1
    `;
    const result = await pool.query(query, [orderId]);
    return result.rows;
  }

  // Update order status
  static async updateStatus(id, status) {
    const query = 'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *';
    const result = await pool.query(query, [status, id]);
    return result.rows[0];
  }

  // Update payment reference
  static async updatePaymentRef(id, paymentRef, status = 'paid') {
    const query = 'UPDATE orders SET payment_ref = $1, status = $2, updated_at = NOW() WHERE id = $3 RETURNING *';
    const result = await pool.query(query, [paymentRef, status, id]);
    return result.rows[0];
  }

  static async completePayment(id, paymentRef) {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const orderResult = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id]);
      const order = orderResult.rows[0];

      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status === 'paid') {
        await client.query('COMMIT');
        return order;
      }

      const itemsResult = await client.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
        [id]
      );

      for (const item of itemsResult.rows) {
        const updatedProduct = await Product.decrementStock(client, item.product_id, item.quantity);
        if (!updatedProduct) {
          throw new Error(`Insufficient stock for product ${item.product_id}`);
        }
      }

      const updatedOrderResult = await client.query(
        `UPDATE orders
         SET payment_ref = COALESCE($1, payment_ref), status = 'paid', updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [paymentRef, id]
      );

      await client.query('COMMIT');
      return updatedOrderResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

module.exports = Order;
