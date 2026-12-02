"use strict";
function first(items) {
    return items[0];
}
function getProperty(object, key) {
    return object[key];
}
const categoryLabels = {
    peripherals: "Периферия",
    monitors: "Мониторы",
    audio: "Аудио"
};
function createPage(items, page, pageSize) {
    const start = (page - 1) * pageSize;
    return {
        items: items.slice(start, start + pageSize),
        total: items.length,
        page,
        pageSize
    };
}
function createProduct(id, data) {
    return { id, ...data };
}
function updateProduct(product, patch) {
    return { ...product, ...patch };
}
function toProductCard(product) {
    return {
        id: product.id,
        name: product.name,
        price: product.price
    };
}
const products = [
    { id: 1, name: "Keyboard", price: 3500, category: "peripherals", description: "Mechanical" },
    { id: 2, name: "Mouse", price: 1200, category: "peripherals" }
];
const newProductData = {
    name: "Monitor",
    price: 18000,
    category: "monitors"
};
products.push(createProduct(3, newProductData));
products[0] = updateProduct(products[0], { price: 4200 });
const firstProduct = first(products);
if (firstProduct !== undefined) {
    const firstName = getProperty(firstProduct, "name");
    const firstPrice = getProperty(firstProduct, "price");
    console.log("Первый товар:", firstName, firstPrice);
}
for (const product of products) {
    const categoryLabel = categoryLabels[product.category] ?? product.category;
    console.log(`#${product.id} ${product.name} (${categoryLabel}) — ${product.price} руб.`);
}
const cards = products.map(toProductCard);
const firstPage = createPage(cards, 1, 2);
console.log("Страница карточек:", firstPage);
