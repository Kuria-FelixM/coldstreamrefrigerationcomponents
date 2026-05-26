const express = require('express');
const session = require('express-session');
const path = require('path');
const { Pool } = require('pg');
const { initializeDatabase } = require('./config/database');
require('dotenv').config();

const app = express();

// Database pool for sessions
const pool = new Pool({
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  host: process.env.DATABASE_HOST,
  port: process.env.DATABASE_PORT,
  database: process.env.DATABASE_NAME,
});

// Session setup with PostgreSQL
const pgSession = require('connect-pg-simple')(session);

app.use(session({
  store: new pgSession({
    pool: pool,
    tableName: 'sessions',
    createTableIfMissing: true,
  }),
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  },
}));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/css', express.static(path.join(__dirname, '..', 'css')));
app.use('/js', express.static(path.join(__dirname, '..', 'js')));
app.use('/img', express.static(path.join(__dirname, '..', 'img')));
app.use('/assets', express.static(path.join(__dirname, '..', 'assets')));
app.use('/wp-content', express.static(path.join(__dirname, '..', 'wp-content')));
app.use('/wp-includes', express.static(path.join(__dirname, '..', 'wp-includes')));
app.use('/robots.txt', express.static(path.join(__dirname, '..', 'robots.txt')));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/shop', require('./routes/products'));
app.use('/checkout', require('./routes/checkout'));
app.use('/api/payments', require('./routes/payments'));
app.use('/admin', require('./routes/admin'));

// Home page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.get('/about.html', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'about.html'));
});

app.get('/service.html', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'service.html'));
});

app.get('/contact.html', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'contact.html'));
});

// Cart page (simple HTML, AJAX-powered)
app.get('/cart', (req, res) => {
  res.render('cart');
});

// Order confirmation page
app.get('/order/:orderId', async (req, res) => {
  try {
    const Order = require('./models/Order');
    const order = await Order.getById(req.params.orderId);
    const items = await Order.getItems(req.params.orderId);

    if (!order) {
      return res.status(404).send('Order not found');
    }

    res.render('order-confirmation', {
      order,
      items,
    });
  } catch (error) {
    console.error('Error loading order:', error);
    res.status(500).send('Error loading order');
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).send('Page not found');
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).send('Internal server error');
});

// Start server
const PORT = process.env.PORT || 3000;

initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  });
