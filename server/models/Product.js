const { pool } = require('../config/database');

class Product {
  // Get all products
  static async getAll() {
    const query = 'SELECT * FROM products ORDER BY created_at DESC';
    const result = await pool.query(query);
    return result.rows;
  }

  // Get products by category
  static async getByCategory(category) {
    const query = 'SELECT * FROM products WHERE category = $1 ORDER BY created_at DESC';
    const result = await pool.query(query, [category]);
    return result.rows;
  }

  // Get single product by ID
  static async getById(id) {
    const query = 'SELECT * FROM products WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  // Create new product
  static async create(productData) {
    const {
      name,
      description,
      category,
      price,
      sale_price,
      is_on_sale,
      stock_quantity,
      sku,
      image_url,
    } = productData;

    const query = `
      INSERT INTO products (name, description, category, price, sale_price, is_on_sale, stock_quantity, sku, image_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const result = await pool.query(query, [
      name,
      description,
      category,
      price,
      sale_price,
      is_on_sale,
      stock_quantity,
      sku,
      image_url,
    ]);

    return result.rows[0];
  }

  // Update product
  static async update(id, productData) {
    const {
      name,
      description,
      category,
      price,
      sale_price,
      is_on_sale,
      stock_quantity,
      sku,
      image_url,
    } = productData;

    const query = `
      UPDATE products
      SET name = $1, description = $2, category = $3, price = $4, sale_price = $5, is_on_sale = $6, stock_quantity = $7, sku = $8, image_url = $9, updated_at = NOW()
      WHERE id = $10
      RETURNING *
    `;

    const result = await pool.query(query, [
      name,
      description,
      category,
      price,
      sale_price,
      is_on_sale,
      stock_quantity,
      sku,
      image_url,
      id,
    ]);

    return result.rows[0];
  }

  // Delete product
  static async delete(id) {
    const query = 'DELETE FROM products WHERE id = $1';
    await pool.query(query, [id]);
  }

  // Get categories
  static async getCategories() {
    const query = 'SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category';
    const result = await pool.query(query);
    return result.rows.map((row) => row.category);
  }

  // Update stock
  static async updateStock(id, quantity) {
    const query = 'UPDATE products SET stock_quantity = $1, updated_at = NOW() WHERE id = $2 RETURNING *';
    const result = await pool.query(query, [quantity, id]);
    return result.rows[0];
  }

  static async decrementStock(client, id, quantity) {
    const query = `
      UPDATE products
      SET stock_quantity = stock_quantity - $1, updated_at = NOW()
      WHERE id = $2 AND stock_quantity >= $1
      RETURNING *
    `;
    const result = await client.query(query, [quantity, id]);
    return result.rows[0];
  }
}

module.exports = Product;
