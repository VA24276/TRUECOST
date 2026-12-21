
function formatMoney(amount, currency) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency,
    maximumFractionDigits: 0
  }).format(amount);
}

function displayDistricts() {
  const container = document.getElementById("district-list");

  if (!container || typeof districts === "undefined") {
    if (container) {
      container.innerHTML = "<p>Could not load the district database.</p>";
    }
    return;
  }

  container.innerHTML = "";

  districts.forEach(function(district) {
    const monthlyTotal =
      district.monthlyRent +
      district.transport +
      district.utilities +
      district.otherCosts;

    const card = document.createElement("div");
    card.className = "district-card";

    card.innerHTML = `
      <p class="eyebrow">${district.country.toUpperCase()}</p>
      <h3>${district.name}</h3>
      <p class="district-city">${district.city}</p>

      <div class="district-cost">
        <span>Estimated monthly total</span>
        <strong>${formatMoney(monthlyTotal, district.currency)}</strong>
      </div>

      <div class="district-details">
        <p>Monthly rent: ${formatMoney(district.monthlyRent, district.currency)}</p>
        <p>Transport: ${formatMoney(district.transport, district.currency)}</p>
        <p>Utilities: ${formatMoney(district.utilities, district.currency)}</p>
        <p>Other costs: ${formatMoney(district.otherCosts, district.currency)}</p>
        <p>Illustrative commute: ${district.commuteMinutes} minutes</p>
      </div>

      <p class="district-property">${district.propertyType}</p>
      <p class="district-note">${district.dataNote}</p>
    `;

    container.appendChild(card);
  });
}

displayDistricts();


// USER PROFILE AND RECOMMENDATIONS — UPDATED

const citySelect = document.getElementById("preferred-city");
const budgetInput = document.getElementById("monthly-budget");
const currencyHint = document.getElementById("budget-currency");
const profileForm = document.getElementById("profile-form");
const recommendationArea = document.getElementById("recommendations");

const upfrontBudgetInput = document.getElementById("upfront-budget");
const householdSelect = document.getElementById("household-type");

// Calculate estimated initial move-in cash
function getUpfrontCosts(district) {

  let deposit = 0;
  let total = 0;

  if (district.city === "Tokyo") {

    deposit =
      district.monthlyRent * district.upfront.depositMonths;

    total =
      deposit +
      district.monthlyRent * district.upfront.advanceMonths +
      district.monthlyRent * district.upfront.keyMoneyMonths +
      district.monthlyRent * district.upfront.feesMonths +
      district.upfront.extraCosts;

  } else {

    deposit =
      district.monthlyRent *
      district.upfront.depositAnnualFraction;

    total =
      deposit +
      district.monthlyRent * district.upfront.advanceMonths +
      district.monthlyRent * district.upfront.feesAnnualFraction +
      district.upfront.extraCosts;

  }

  return {
    total: total,
    deposit: deposit
  };

}

// Update currency instructions
function updateBudgetCurrency() {

  if (!citySelect || !currencyHint) return;

  if (citySelect.value === "Tokyo") {
    currencyHint.textContent =
      "Enter your budget in Japanese yen (¥).";
  } else {
    currencyHint.textContent =
      "Enter your budget in Nigerian naira (₦).";
  }

}

if (citySelect) {
  citySelect.addEventListener("change", updateBudgetCurrency);
  updateBudgetCurrency();
}

// Generate recommendations
if (profileForm) {

  profileForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const selectedCity = citySelect.value;
    const budget = Number(budgetInput.value);

    const maxCommute = Number(
      document.getElementById("max-commute").value
    );

    const upfrontBudget = Number(upfrontBudgetInput.value);

    const householdType = householdSelect.value;

    if (!Number.isFinite(budget) || budget <= 0) {
      recommendationArea.textContent =
        "Please enter a valid monthly budget.";
      return;
    }

    if (!Number.isFinite(upfrontBudget) || upfrontBudget <= 0) {
      recommendationArea.textContent =
        "Please enter a valid initial move-in budget.";
      return;
    }

    const matches = districts.filter(function(district) {

      const monthlyTotal =
        district.monthlyRent +
        district.transport +
        district.utilities +
        district.otherCosts;

      const upfront = getUpfrontCosts(district);

      return (
        district.city === selectedCity &&
        monthlyTotal <= budget &&
        district.commuteMinutes <= maxCommute &&
        upfront.total <= upfrontBudget
      );

    });

    if (matches.length === 0) {

      recommendationArea.innerHTML = `
        <h3>No exact matches found</h3>
        <p>
          None of the neighbourhoods in our current database
          meet all three of your selected limits:
          monthly budget, commute and initial move-in cash.
        </p>
        <p>
          Try adjusting your budget, commute preference
          or available move-in cash.
        </p>
      `;

      return;

    }

    recommendationArea.innerHTML = `
      <h3>Your matching neighbourhoods</h3>
      <p>
        We found ${matches.length} neighbourhood(s)
        matching your monthly budget, commute and
        estimated initial move-in budget.
      </p>
    `;

    matches.forEach(function(district) {

      const monthlyTotal =
        district.monthlyRent +
        district.transport +
        district.utilities +
        district.otherCosts;

      const upfront = getUpfrontCosts(district);

      const resultCard = document.createElement("div");

      resultCard.className = "recommendation-card";

      resultCard.innerHTML = `
        <h4>${district.name}</h4>

        <p>
          Estimated monthly cost:
          <strong>
            ${formatMoney(monthlyTotal, district.currency)}
          </strong>
        </p>

        <p>
          Estimated initial move-in cash:
          <strong>
            ${formatMoney(upfront.total, district.currency)}
          </strong>
        </p>

        <p>
          Refundable deposit included:
          ${formatMoney(upfront.deposit, district.currency)}
        </p>

        <p>
          Estimated commute:
          ${district.commuteMinutes} minutes
        </p>

        <p>
          Property type: ${district.propertyType}
        </p>

        <p>
          Household suitability: ${district.household}
        </p>
      `;

      recommendationArea.appendChild(resultCard);

    });

  });

}


// TRUECOST MAP — REVISED INITIALISATION

(function initialiseTruecostMap() {

  const mapElement = document.getElementById("truecost-map");
  const citySelect = document.getElementById("map-city");

  // Check that the required elements exist
  if (!mapElement || !citySelect) {
    console.error("TRUECOST: Map container or city selector not found.");
    return;
  }

  // Check that Leaflet has loaded
  if (typeof L === "undefined") {
    console.error("TRUECOST: Leaflet library has not loaded.");
    return;
  }

  // Prevent accidental duplicate initialisation
  if (mapElement._leaflet_id) {
    console.log("TRUECOST: Map is already initialised.");
    return;
  }

  console.log("TRUECOST: Initialising map...");

  // Create the map
  const map = L.map(mapElement).setView([35.72, 139.78], 11);

  // Add the OpenStreetMap background
  const tiles = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
  {
    attribution: "Tiles &copy; Esri",
    maxZoom: 19
  }
);
  tiles.addTo(map);

  tiles.on("tileerror", function(event) {
    console.error("TRUECOST: Map tile failed to load.", event);
  });

  // Create a layer for the district markers
  const markers = L.layerGroup().addTo(map);

  function showCity(city) {

    markers.clearLayers();

    const selectedDistricts = districts.filter(function(district) {
      return district.city === city;
    });

    selectedDistricts.forEach(function(district) {

      const total =
        district.monthlyRent +
        district.transport +
        district.utilities +
        district.otherCosts;

      L.marker([district.latitude, district.longitude])
        .bindPopup(`
          <strong>${district.name}</strong><br>
          ${district.city}, ${district.country}<br><br>
          Estimated monthly cost:
          <strong>${formatMoney(total, district.currency)}</strong><br>
          Illustrative commute: ${district.commuteMinutes} minutes
        `)
        .addTo(markers);
    });

    if (city === "Tokyo") {
      map.setView([35.72, 139.78], 11);
    } else {
      map.setView([6.55, 3.38], 11);
    }

    // Ensure Leaflet calculates the correct visible map size
    setTimeout(function() {
      map.invalidateSize();
    }, 200);

    console.log("TRUECOST: Displaying " + selectedDistricts.length + " districts in " + city);
  }

  // Show Tokyo initially
  showCity("Tokyo");

  // Allow visitors to switch cities
  citySelect.addEventListener("change", function() {
    showCity(citySelect.value);
  });

  // Expose map for debugging in the browser console
  window.truecostMap = map;

})();
// TRUECOST CALCULATOR — DISTRICT DROPDOWN

const calculatorSelect = document.getElementById("calculator-district");

if (calculatorSelect) {

  districts.forEach(function(district) {

    const option = document.createElement("option");

    option.value = district.id;

    option.textContent =
      district.name + " — " +
      district.city + ", " +
      district.country;

    calculatorSelect.appendChild(option);

  });

}
// TRUECOST CALCULATOR — COST CALCULATIONS

function calculateTruecost() {

  const selectedId = calculatorSelect.value;

  const results = document.getElementById("calculator-results");

  const district = districts.find(function(item) {
    return String(item.id) === String(selectedId);
  });

  if (!district) {
    results.innerHTML =
      "<p>Select a neighbourhood to calculate its costs.</p>";
    return;
  }

  const monthlyTotal =
    district.monthlyRent +
    district.transport +
    district.utilities +
    district.otherCosts;

  let upfrontCost = 0;
  let refundableDeposit = 0;

  if (district.city === "Tokyo") {

    refundableDeposit = district.monthlyRent *
      district.upfront.depositMonths;

    upfrontCost =
      refundableDeposit +
      district.monthlyRent * district.upfront.advanceMonths +
      district.monthlyRent * district.upfront.keyMoneyMonths +
      district.monthlyRent * district.upfront.feesMonths +
      district.upfront.extraCosts;

  } else {

    refundableDeposit =
      district.monthlyRent *
      district.upfront.depositAnnualFraction;

    upfrontCost =
      refundableDeposit +
      district.monthlyRent * district.upfront.advanceMonths +
      district.monthlyRent * district.upfront.feesAnnualFraction +
      district.upfront.extraCosts;

  }

  results.innerHTML = `

    <div class="cost-results">

      <h3>${district.name}, ${district.city}</h3>

      <div class="cost-total">
        <p>Estimated monthly living cost</p>
        <h2>${formatMoney(monthlyTotal, district.currency)}</h2>
      </div>

      <h4>Monthly cost breakdown</h4>

      <div class="cost-row">
        <span>Monthly rent</span>
        <strong>${formatMoney(district.monthlyRent, district.currency)}</strong>
      </div>

      <div class="cost-row">
        <span>Transport</span>
        <strong>${formatMoney(district.transport, district.currency)}</strong>
      </div>

      <div class="cost-row">
        <span>Utilities</span>
        <strong>${formatMoney(district.utilities, district.currency)}</strong>
      </div>

      <div class="cost-row">
        <span>Other expenses</span>
        <strong>${formatMoney(district.otherCosts, district.currency)}</strong>
      </div>

      <hr>

      <h4>Initial move-in cash estimate</h4>

      <div class="cost-total">
        <h2>${formatMoney(upfrontCost, district.currency)}</h2>
      </div>

      <div class="cost-row">
        <span>Of which refundable deposit</span>
        <strong>${formatMoney(refundableDeposit, district.currency)}</strong>
      </div>

      <p class="calculator-note">
        These are illustrative estimates, not live rental quotations.
        Actual deposits, advance payments and fees vary by property
        and landlord. The refundable deposit is included in the
        initial cash requirement, but is not treated as a permanent
        living expense.
      </p>

    </div>

  `;

}

calculatorSelect.addEventListener("change", calculateTruecost);

// TRUECOST — COMPARISON DROPDOWNS

const compareSelectOne = document.getElementById("compare-district-one");
const compareSelectTwo = document.getElementById("compare-district-two");

function populateComparisonDropdown(selectElement) {

  if (!selectElement) return;

  districts.forEach(function(district) {

    const option = document.createElement("option");

    option.value = district.id;
    option.textContent =
      district.name + " — " +
      district.city + ", " +
      district.country;

    selectElement.appendChild(option);

  });

}

populateComparisonDropdown(compareSelectOne);
populateComparisonDropdown(compareSelectTwo);

// TRUECOST — DISTRICT COMPARISON CALCULATIONS

function updateComparison() {

  const results = document.getElementById("comparison-results");

  const first = districts.find(function(district) {
    return String(district.id) === String(compareSelectOne.value);
  });

  const second = districts.find(function(district) {
    return String(district.id) === String(compareSelectTwo.value);
  });

  if (!first || !second) {
    results.innerHTML =
      "<p>Select two neighbourhoods to compare them.</p>";
    return;
  }

  function getMonthlyTotal(district) {
    return district.monthlyRent +
      district.transport +
      district.utilities +
      district.otherCosts;
  }

  const firstTotal = getMonthlyTotal(first);
  const secondTotal = getMonthlyTotal(second);

  const sameCurrency = first.currency === second.currency;

  let comparisonMessage = "";

  if (sameCurrency) {

    if (firstTotal < secondTotal) {
      comparisonMessage =
        first.name + " has the lower estimated monthly cost.";
    } else if (secondTotal < firstTotal) {
      comparisonMessage =
        second.name + " has the lower estimated monthly cost.";
    } else {
      comparisonMessage =
        "Both neighbourhoods have the same estimated monthly cost.";
    }

  } else {

    comparisonMessage =
      "These neighbourhoods use different currencies. " +
      "Their costs are shown separately and are not ranked.";

  }

  function costRow(label, firstValue, secondValue) {
    return `
      <div class="cost-row">
        <span>${label}</span>
        <strong>${formatMoney(firstValue, first.currency)}</strong>
        <strong>${formatMoney(secondValue, second.currency)}</strong>
      </div>
    `;
  }

  results.innerHTML = `

    <div class="comparison-results">

      <div class="comparison-message">
        <h3>Comparison results</h3>
        <p>${comparisonMessage}</p>
      </div>

      <div class="comparison-columns">

        <div class="comparison-card">
          <h3>${first.name}</h3>
          <p>${first.city}, ${first.country}</p>
          <h2>${formatMoney(firstTotal, first.currency)}</h2>
          <small>Estimated monthly cost</small>
        </div>

        <div class="comparison-card">
          <h3>${second.name}</h3>
          <p>${second.city}, ${second.country}</p>
          <h2>${formatMoney(secondTotal, second.currency)}</h2>
          <small>Estimated monthly cost</small>
        </div>

      </div>

      <h4>Detailed cost comparison</h4>

      <div class="comparison-row">
        <strong>Expense</strong>
        <strong>${first.name}</strong>
        <strong>${second.name}</strong>
      </div>

      ${costRow("Monthly rent", first.monthlyRent, second.monthlyRent)}
      ${costRow("Transport", first.transport, second.transport)}
      ${costRow("Utilities", first.utilities, second.utilities)}
      ${costRow("Other expenses", first.otherCosts, second.otherCosts)}
      ${costRow("Total monthly cost", firstTotal, secondTotal)}

      <div class="comparison-row">
        <span>Illustrative commute</span>
        <strong>${first.commuteMinutes} min</strong>
        <strong>${second.commuteMinutes} min</strong>
      </div>

      <p class="calculator-note">
        Figures are estimates based on the TRUECOST district dataset.
        Commute times are illustrative, and actual expenses vary.
        Different currencies are not directly comparable without
        an exchange-rate conversion.
      </p>

    </div>

  `;

}

compareSelectOne.addEventListener("change", updateComparison);
compareSelectTwo.addEventListener("change", updateComparison);
