interface Product {
    id: number;
    name: string;
    price: number;
    category: string;
    description?: string;
}

function first<T>(items: T[]): T | undefined {
    return items[0];
}

function getProperty<T, K extends keyof T>(object: T, key: K): T[K] {
    return object[key];
}

interface Page<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
}

type ProductCard = Pick<Product, "id" | "name" | "price">;
type ProductCreate = Omit<Product, "id">;
type ProductPatch = Partial<Pick<Product, "name" | "price" | "description">>;

const categoryLabels: Record<string, string> = {
    peripherals: "Периферия",
    monitors: "Мониторы",
    audio: "Аудио"
};

function createPage<T>(items: T[], page: number, pageSize: number): Page<T> {
    const start = (page - 1) * pageSize;
    return {
        items: items.slice(start, start + pageSize),
        total: items.length,
        page,
        pageSize
    };
}

function createProduct(id: number, data: ProductCreate): Product {
    return { id, ...data };
}

function updateProduct(product: Product, patch: ProductPatch): Product {
    return { ...product, ...patch };
}

function toProductCard(product: Product): ProductCard {
    return {
        id: product.id,
        name: product.name,
        price: product.price
    };
}

const products: Product[] = [
    { id: 1, name: "Keyboard", price: 3500, category: "peripherals", description: "Mechanical" },
    { id: 2, name: "Mouse", price: 1200, category: "peripherals" }
];

const newProductData: ProductCreate = {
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

const cards: ProductCard[] = products.map(toProductCard);
const firstPage: Page<ProductCard> = createPage(cards, 1, 2);
console.log("Страница карточек:", firstPage);