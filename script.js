
const $ = id => document.getElementById(id);

const fields = [
    "invoiceNumber", "invoiceDate", "dueDate",
    "businessName", "businessEmail", "businessAddress",
    "customerName", "customerEmail", "customerAddress",
    "taxRate", "discount", "notes"
];

// Invoice defaults
$("invoiceDate").value = new Date().toISOString().slice(0, 10);
$("invoiceNumber").value = "INV-" + Date.now().toString().slice(-8);

// Add item
function addItem(description = "", quantity = 1, rate = 0) {
    const row = document.createElement("div");
    row.className = "item-row";

    const desc = document.createElement("input");
    desc.placeholder = "Product or service";
    desc.value = description;
    desc.className = "description";

    const qty = document.createElement("input");
    qty.type = "number";
    qty.min = "0";
    qty.step = "any";
    qty.value = quantity;
    qty.className = "quantity";

    const price = document.createElement("input");
    price.type = "number";
    price.min = "0";
    price.step = "any";
    price.value = rate;
    price.className = "rate";

    const amount = document.createElement("span");
    amount.className = "item-amount";

    const remove = document.createElement("button");
    remove.textContent = "×";
    remove.className = "remove-button";
    remove.type = "button";

    row.append(desc, qty, price, amount, remove);
    $("items").appendChild(row);

    [desc, qty, price].forEach(input => {
        input.addEventListener("input", calculateTotal);
    });

    remove.addEventListener("click", () => {
        row.remove();
        calculateTotal();
    });

    calculateTotal();
}

// Get invoice items
function getItems() {
    return [...document.querySelectorAll(".item-row")].map(row => ({
        description: row.querySelector(".description").value,
        quantity: Number(row.querySelector(".quantity").value) || 0,
        rate: Number(row.querySelector(".rate").value) || 0
    }));
}

// Calculate totals
function calculateTotal() {
    let subtotal = 0;

    document.querySelectorAll(".item-row").forEach(row => {
        const qty = Math.max(0, Number(row.querySelector(".quantity").value) || 0);
        const rate = Math.max(0, Number(row.querySelector(".rate").value) || 0);

        const amount = qty * rate;
        row.querySelector(".item-amount").textContent = "$" + amount.toFixed(2);

        subtotal += amount;
    });

    const taxRate = Math.max(0, Math.min(100, Number($("taxRate").value) || 0));
    const discount = Math.max(0, Number($("discount").value) || 0);

    const taxableAmount = Math.max(0, subtotal - discount);
    const tax = taxableAmount * taxRate / 100;
    const total = taxableAmount + tax;

    $("subtotal").textContent = "$" + subtotal.toFixed(2);
    $("taxAmount").textContent = "$" + tax.toFixed(2);
    $("grandTotal").textContent = "$" + total.toFixed(2);

    return { subtotal, tax, total, discount };
}

// Collect invoice data
function getInvoiceData() {
    const data = {};

    fields.forEach(id => {
        data[id] = $(id).value;
    });

    data.items = getItems();
    return data;
}

// Restore invoice
function setInvoiceData(data) {
    fields.forEach(id => {
        $(id).value = data[id] ?? "";
    });

    $("items").innerHTML = "";

    (data.items || []).forEach(item => {
        addItem(item.description, item.quantity, item.rate);
    });

    if (!data.items || data.items.length === 0) addItem();

    calculateTotal();
}

// Save invoice
function saveInvoice() {
    const data = getInvoiceData();

    if (!data.businessName || !data.customerName) {
        showMessage("Enter your business and customer names.");
        return;
    }

    try {
        const saved = JSON.parse(localStorage.getItem("smartInvoices") || "{}");
        saved[data.invoiceNumber] = data;

        localStorage.setItem("smartInvoices", JSON.stringify(saved));

        showMessage("Invoice saved successfully!");
    } catch (error) {
        showMessage("Unable to save invoice.");
    }
}

// Load invoice
function loadInvoice() {
    const saved = JSON.parse(localStorage.getItem("smartInvoices") || "{}");
    const numbers = Object.keys(saved);

    if (!numbers.length) {
        showMessage("No saved invoices found.");
        return;
    }

    const selected = prompt("Enter invoice number:\n" + numbers.join("\n"));

    if (selected && saved[selected]) {
        setInvoiceData(saved[selected]);
        showMessage("Invoice loaded successfully!");
    } else if (selected) {
        showMessage("Invoice not found.");
    }
}

// Message
function showMessage(message) {
    $("message").textContent = message;
}

// Upgrade popup
function showUpgrade() {
    $("upgradeModal").style.display = "flex";
    $("upgradeMessage").textContent = "";
}

function closeUpgrade() {
    $("upgradeModal").style.display = "none";
}

function startUpgrade() {
    $("upgradeMessage").textContent =
        "Coming soon! Online payments are not enabled yet.";
}

// Close popup when clicking outside
$("upgradeModal").addEventListener("click", event => {
    if (event.target === $("upgradeModal")) {
        closeUpgrade();
    }
});

// Generate PDF
function downloadPDF() {
    if (!window.jspdf) {
        showMessage("PDF library unavailable. Check your internet connection.");
        return;
    }

    const data = getInvoiceData();
    const totals = calculateTotal();

    if (!data.businessName || !data.customerName) {
        showMessage("Enter business and customer names first.");
        return;
    }

    if (!data.items.length) {
        showMessage("Add at least one item.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF();

    let y = 20;

    pdf.setFontSize(24);
    pdf.setTextColor(30, 64, 175);
    pdf.text("INVOICE", 145, y);

    y = 35;

    pdf.setFontSize(16);
    pdf.setTextColor(50, 50, 50);
    pdf.text(data.businessName, 15, y);

    y += 7;
    pdf.setFontSize(10);
    pdf.text(data.businessEmail || "", 15, y);
    y += 6;

    const businessAddress = pdf.splitTextToSize(data.businessAddress || "", 80);
    pdf.text(businessAddress, 15, y);
    y += businessAddress.length * 5 + 8;

    pdf.text("Invoice Number: " + data.invoiceNumber, 130, 35);
    pdf.text("Invoice Date: " + data.invoiceDate, 130, 42);
    pdf.text("Due Date: " + data.dueDate, 130, 49);

    pdf.setFontSize(12);
    pdf.text("BILL TO:", 15, y);
    y += 8;

    pdf.setFontSize(10);
    pdf.text(data.customerName, 15, y);
    y += 6;
    pdf.text(data.customerEmail || "", 15, y);
    y += 6;

    const customerAddress = pdf.splitTextToSize(data.customerAddress || "", 100);
    pdf.text(customerAddress, 15, y);
    y += customerAddress.length * 5 + 10;

    if (y > 240) {
        pdf.addPage();
        y = 20;
    }

    pdf.setFillColor(30, 64, 175);
    pdf.rect(15, y - 6, 180, 10, "F");

    pdf.setTextColor(255, 255, 255);
    pdf.text("Description", 18, y);
    pdf.text("Qty", 110, y);
    pdf.text("Rate", 135, y);
    pdf.text("Amount", 165, y);

    y += 12;
    pdf.setTextColor(50, 50, 50);

    data.items.forEach(item => {
        const description = pdf.splitTextToSize(item.description || "Item", 85);
        const lineHeight = Math.max(8, description.length * 5);

        if (y + lineHeight > 270) {
            pdf.addPage();
            y = 20;
        }

        pdf.text(description, 18, y);
        pdf.text(String(item.quantity), 110, y);
        pdf.text("$" + item.rate.toFixed(2), 135, y);
        pdf.text("$" + (item.quantity * item.rate).toFixed(2), 165, y);

        y += lineHeight + 3;
    });

    y += 8;

    if (y > 240) {
        pdf.addPage();
        y = 20;
    }

    pdf.text("Subtotal: $" + totals.subtotal.toFixed(2), 135, y);
    y += 8;
    pdf.text("Discount: $" + totals.discount.toFixed(2), 135, y);
    y += 8;
    pdf.text("Tax: $" + totals.tax.toFixed(2), 135, y);
    y += 10;

    pdf.setFontSize(14);
    pdf.setTextColor(30, 64, 175);
    pdf.text("TOTAL: $" + totals.total.toFixed(2), 135, y);

    y += 15;

    if (data.notes) {
        pdf.setFontSize(10);
        pdf.setTextColor(50, 50, 50);

        if (y > 260) {
            pdf.addPage();
            y = 20;
        }

        pdf.text("Notes:", 15, y);
        y += 6;
        pdf.text(pdf.splitTextToSize(data.notes, 170), 15, y);
    }

    const filename = (data.invoiceNumber || "invoice")
        .replace(/[^a-zA-Z0-9_-]/g, "_");

    pdf.save(filename + ".pdf");
    showMessage("Your invoice PDF has been generated!");
}

// Automatic calculations
$("taxRate").addEventListener("input", calculateTotal);
$("discount").addEventListener("input", calculateTotal);

// Start with one item
addItem();
