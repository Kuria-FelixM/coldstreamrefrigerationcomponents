function formatMoney(value) {
  return Number(value || 0).toLocaleString();
}

async function fetchCartState() {
  const response = await fetch('/shop/api/cart');
  return response.json();
}

async function postCartAction(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  return response.json();
}

window.ShopCart = {
  formatMoney,
  fetchCartState,
  postCartAction,
};
