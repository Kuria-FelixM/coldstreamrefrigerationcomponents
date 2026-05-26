document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('checkout-form');
  if (!form) {
    return;
  }

  const errorBox = document.getElementById('error-message');
  const successBox = document.getElementById('success-message');
  const submitButton = form.querySelector('button[type="submit"]');

  const showMessage = (element, message) => {
    element.textContent = message;
    element.style.display = 'block';
  };

  const hideMessages = () => {
    errorBox.style.display = 'none';
    successBox.style.display = 'none';
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideMessages();

    submitButton.disabled = true;
    submitButton.textContent = 'Processing...';

    const formData = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch('/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showMessage(errorBox, data.message || 'Unable to place your order right now.');
        submitButton.disabled = false;
        submitButton.textContent = 'Place Order';
        return;
      }

      showMessage(successBox, data.message || 'Order created successfully.');

      window.setTimeout(() => {
        window.location.href = data.paymentUrl || `/order/${data.orderId}`;
      }, 1200);
    } catch (error) {
      showMessage(errorBox, 'Something went wrong while creating your order. Please try again.');
      submitButton.disabled = false;
      submitButton.textContent = 'Place Order';
    }
  });
});
