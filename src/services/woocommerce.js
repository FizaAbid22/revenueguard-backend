const axios = require("axios");
const {
  WOO_URL,
  WOO_CONSUMER_KEY,
  WOO_CONSUMER_SECRET,
  SNAPSHOT_WINDOW_MS
} = require("../config/env");

const WINDOW_MS = SNAPSHOT_WINDOW_MS;
const ORDER_PAGE_SIZE = 100;
const PRODUCT_PAGE_SIZE = 100;
const LOW_STOCK_FALLBACK = 5;
const EXCLUDED_REVENUE_STATUSES = new Set(["cancelled", "refunded", "failed", "trash"]);
const CANCELED_STATUSES = new Set(["cancelled", "refunded", "failed"]);

function buildWindowLabel(windowMs, prefix) {
  const minutes = Math.round(windowMs / (60 * 1000));

  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${prefix}_${hours}_hours`;
  }

  return `${prefix}_${minutes}_minutes`;
}

function buildWooBaseUrl(client = {}) {
  if (client.site_url) {
    return `${client.site_url.replace(/\/$/, "")}/wp-json/wc/v3`;
  }

  return WOO_URL;
}

function buildWooAuth(client = {}) {
  return {
    username: client.consumer_key || WOO_CONSUMER_KEY,
    password: client.consumer_secret || WOO_CONSUMER_SECRET
  };
}

function parseOrderDate(order) {
  const rawDate = order.date_created_gmt || order.date_created;

  if (!rawDate) {
    return new Date(0);
  }

  // WooCommerce GMT fields often omit the trailing "Z"; add it so Node parses them as UTC.
  if (order.date_created_gmt && !rawDate.endsWith("Z")) {
    return new Date(`${rawDate}Z`);
  }

  return new Date(rawDate);
}

function isWithinWindow(date, start, end) {
  const time = date.getTime();
  return time >= start.getTime() && time < end.getTime();
}

async function fetchAllPages({ baseUrl, resource, auth, params = {}, pageSize = 100 }) {
  const items = [];
  let page = 1;

  while (true) {
    const response = await axios.get(`${baseUrl}/${resource}`, {
      auth,
      params: {
        per_page: pageSize,
        page,
        ...params
      }
    });

    const pageItems = Array.isArray(response.data) ? response.data : [];
    items.push(...pageItems);

    if (pageItems.length < pageSize) {
      break;
    }

    page += 1;
  }

  return items;
}

function calculateRevenue(orders) {
  return orders.reduce((sum, order) => {
    if (EXCLUDED_REVENUE_STATUSES.has(order.status)) {
      return sum;
    }

    return sum + parseFloat(order.total || 0);
  }, 0);
}

function calculateCanceledOrders(orders) {
  return orders.filter((order) => CANCELED_STATUSES.has(order.status)).length;
}

function buildTopProducts(orders, limit = 5) {
  const productMap = new Map();

  for (const order of orders) {
    if (EXCLUDED_REVENUE_STATUSES.has(order.status)) {
      continue;
    }

    for (const item of order.line_items || []) {
      const key = item.product_id || item.name;
      const current = productMap.get(key) || {
        product_id: item.product_id || null,
        name: item.name || "Unknown product",
        quantity: 0,
        revenue: 0
      };

      current.quantity += Number(item.quantity || 0);
      current.revenue += parseFloat(item.total || 0);
      productMap.set(key, current);
    }
  }

  return [...productMap.values()]
    .sort((a, b) => {
      if (b.revenue !== a.revenue) {
        return b.revenue - a.revenue;
      }

      return b.quantity - a.quantity;
    })
    .slice(0, limit);
}

function summarizeStockIssues(products) {
  const outOfStock = [];
  const lowStock = [];

  for (const product of products) {
    const stockQuantity = Number(product.stock_quantity ?? 0);
    const lowStockThreshold = Number(product.low_stock_amount ?? LOW_STOCK_FALLBACK);
    const tracksStock = product.manage_stock === true;

    if (product.stock_status === "outofstock" || stockQuantity <= 0) {
      outOfStock.push({
        id: product.id,
        name: product.name,
        stock_quantity: stockQuantity
      });
      continue;
    }

    if (tracksStock && stockQuantity <= lowStockThreshold) {
      lowStock.push({
        id: product.id,
        name: product.name,
        stock_quantity: stockQuantity
      });
    }
  }

  return {
    out_of_stock_count: outOfStock.length,
    low_stock_count: lowStock.length,
    out_of_stock_products: outOfStock.slice(0, 10),
    low_stock_products: lowStock.slice(0, 10)
  };
}

function buildWindowSummary(orders) {
  return {
    total_orders: orders.filter((order) => !CANCELED_STATUSES.has(order.status)).length,
    total_revenue: calculateRevenue(orders),
    canceled_orders: calculateCanceledOrders(orders),
    top_products: buildTopProducts(orders)
  };
}

const fetchWooCommerceSnapshot = async (client = {}) => {
  try {
    const baseUrl = buildWooBaseUrl(client);
    const auth = buildWooAuth(client);
    const now = new Date();
    const currentWindowStart = new Date(now.getTime() - WINDOW_MS);
    const previousWindowStart = new Date(now.getTime() - WINDOW_MS * 2);

    const [orders, products] = await Promise.all([
      fetchAllPages({
        baseUrl,
        resource: "orders",
        auth,
        pageSize: ORDER_PAGE_SIZE,
        params: {
          after: previousWindowStart.toISOString(),
          orderby: "date",
          order: "desc"
        }
      }),
      fetchAllPages({
        baseUrl,
        resource: "products",
        auth,
        pageSize: PRODUCT_PAGE_SIZE,
        params: {
          orderby: "date",
          order: "desc"
        }
      })
    ]);

    const currentOrders = orders.filter((order) =>
      isWithinWindow(parseOrderDate(order), currentWindowStart, now)
    );
    const previousOrders = orders.filter((order) =>
      isWithinWindow(parseOrderDate(order), previousWindowStart, currentWindowStart)
    );

    const currentSummary = buildWindowSummary(currentOrders);
    const previousSummary = buildWindowSummary(previousOrders);
    const stockIssues = summarizeStockIssues(products);

    return {
      source: "woocommerce",
      client_id: client.id || null,
      site_url: client.site_url || null,
      timestamp: now.toISOString(),
      windows: {
        current: {
          label: buildWindowLabel(WINDOW_MS, "last"),
          start: currentWindowStart.toISOString(),
          end: now.toISOString(),
          ...currentSummary
        },
        previous: {
          label: buildWindowLabel(WINDOW_MS, "previous"),
          start: previousWindowStart.toISOString(),
          end: currentWindowStart.toISOString(),
          ...previousSummary
        }
      },
      inventory: stockIssues,
      data: {
        orders,
        products
      }
    };
  } catch (error) {
    console.error(
      "WooCommerce Error:",
      client.site_url || "default",
      error.response?.data || error.message
    );
    return null;
  }
};

module.exports = { fetchWooCommerceSnapshot };
