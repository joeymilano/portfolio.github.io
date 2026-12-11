const stops = document.getElementById('stops');
const stopCount = document.getElementById('stop-count');
const orders = document.getElementById('orders');
const numberFormat = new Intl.NumberFormat(document.documentElement.lang);

function updateOrders() {
  // Only the intermediate stops can change order. Departure and return are fixed.
  const count = stops.valueAsNumber;
  let permutations = 1;
  for (let i = 2; i <= count; i++) {
    permutations *= i;
  }
  stopCount.textContent = count;
  orders.value = numberFormat.format(permutations);
}

stops.addEventListener('input', updateOrders);
updateOrders();
stops.hidden = false;
