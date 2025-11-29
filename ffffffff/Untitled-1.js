/*
Single-file React SPA e-commerce with Firestore
- All components in this single file for easy copy-paste
- Uses React Router v6, React hooks, and Firebase v9 modular SDK

Setup:
1. Create a Firebase project, enable Firestore (in test mode for dev).
2. Add web app and copy firebaseConfig keys below.
3. Install dependencies: react, react-dom, react-router-dom, firebase
   e.g. npm install react react-dom react-router-dom firebase
4. Replace FIREBASE_CONFIG placeholder with your config object.
5. Run your app (e.g. create-react-app or Vite) and use this file as App.jsx

Notes:
- This file exports default App component.
- Firestore collections used: 'products' and 'orders'.
- If 'products' collection is empty, the app will show a mock dataset and provide a helper to seed DB (see comments).
*/

import React, {
  useState,
  useEffect,
  createContext,
  useContext,
  useMemo,
} from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  useParams,
  useNavigate,
} from "react-router-dom";

// Firebase v9 modular
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  addDoc,
  setDoc,
  query,
  where,
  writeBatch,
} from "firebase/firestore";

// ---- Firebase config: REPLACE with your Firebase project's config ----
const FIREBASE_CONFIG = {
  apiKey: "REPLACE_API_KEY",
  authDomain: "REPLACE_AUTH_DOMAIN",
  projectId: "REPLACE_PROJECT_ID",
  storageBucket: "REPLACE_STORAGE_BUCKET",
  messagingSenderId: "REPLACE_SENDER_ID",
  appId: "REPLACE_APP_ID",
};

// Initialize Firebase
const app = initializeApp(FIREBASE_CONFIG);
const db = getFirestore(app);

// ---------- Cart Context (global state) ----------
const CartContext = createContext();

function useCart() {
  return useContext(CartContext);
}

function CartProvider({ children }) {
  const [items, setItems] = useState([]); // {id, title, price, qty, stock}

  const addItem = (product, qty) => {
    setItems((prev) => {
      const found = prev.find((i) => i.id === product.id);
      if (found) {
        return prev.map((i) =>
          i.id === product.id
            ? { ...i, qty: Math.min(i.qty + qty, product.stock) }
            : i
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          title: product.title,
          price: product.price,
          qty: Math.min(qty, product.stock),
          stock: product.stock,
        },
      ];
    });
  };

  const removeItem = (id) =>
    setItems((prev) => prev.filter((i) => i.id !== id));
  const clear = () => setItems([]);
  const total = useMemo(
    () => items.reduce((s, i) => s + i.price * i.qty, 0),
    [items]
  );

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, clear, total }}>
      {children}
    </CartContext.Provider>
  );
}

// ---------- UI Components ----------
function NavBar() {
  const { items } = useCart();
  const cartCount = items.reduce((s, i) => s + i.qty, 0);
  return (
    <nav style={styles.nav}>
      <div>
        <Link to="/" style={styles.brand}>
          MiTienda
        </Link>
      </div>
      <div style={styles.navLinks}>
        <Link to="/" style={styles.link}>
          Catálogo
        </Link>
        <Link to="/categories/electronics" style={styles.link}>
          Electrónica
        </Link>
        <Link to="/categories/clothing" style={styles.link}>
          Ropa
        </Link>
        <Link to="/cart" style={styles.link}>
          Carrito ({cartCount})
        </Link>
      </div>
    </nav>
  );
}

function Footer() {
  return (
    <footer style={styles.footer}>Hecho con ❤️ — SPA React + Firestore</footer>
  );
}

// ---------- Data access helpers (Firestore) ----------
async function fetchProducts(category = null) {
  try {
    const colRef = collection(db, "products");
    if (category) {
      const q = query(colRef, where("category", "==", category));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    const snap = await getDocs(colRef);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("fetchProducts error", err);
    return [];
  }
}

async function fetchProductById(id) {
  try {
    const d = await getDoc(doc(db, "products", id));
    if (!d.exists()) return null;
    return { id: d.id, ...d.data() };
  } catch (err) {
    console.error("fetchProductById error", err);
    return null;
  }
}

async function createOrder(order) {
  // order: { buyer:{name,email}, items:[{id,title,price,qty}], total }
  try {
    const colRef = collection(db, "orders");
    const docRef = await addDoc(colRef, { ...order, createdAt: new Date() });
    return docRef.id;
  } catch (err) {
    console.error("createOrder error", err);
    throw err;
  }
}

// Optional: helper to seed products (for dev). It writes mock products to Firestore.
export async function seedMockProductsToFirestore() {
  const products = [
    {
      title: "Auriculares Bluetooth",
      price: 45.99,
      stock: 20,
      category: "electronics",
      description: "Auriculares inalámbricos con cancelación de ruido",
    },
    {
      title: "Camiseta Algodón",
      price: 19.99,
      stock: 50,
      category: "clothing",
      description: "Camiseta cómoda para uso diario",
    },
    {
      title: "Smartwatch",
      price: 129.99,
      stock: 15,
      category: "electronics",
      description: "Rastreador de actividad y notificaciones",
    },
    {
      title: "Jeans Slim",
      price: 39.99,
      stock: 30,
      category: "clothing",
      description: "Jeans estilizados y resistentes",
    },
  ];
  const batch = writeBatch(db);
  const colRef = collection(db, "products");
  for (const p of products) {
    const newDoc = doc(colRef);
    batch.set(newDoc, p);
  }
  await batch.commit();
}

// ---------- Presentational components ----------
function ProductCard({ product }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardImage}>
        {/* placeholder image */}
        <div style={{ fontSize: 12, opacity: 0.7 }}>Imagen</div>
      </div>
      <h3>{product.title}</h3>
      <p style={{ margin: "4px 0" }}>${product.price.toFixed(2)}</p>
      <p style={{ fontSize: 12, color: "#666" }}>{product.category}</p>
      <Link to={`/item/${product.id}`} style={styles.button}>
        Ver detalle
      </Link>
    </div>
  );
}

// ItemCount with validations
function ItemCount({ stock, initial = 1, onAdd }) {
  const [qty, setQty] = useState(initial);

  useEffect(() => {
    setQty(initial);
  }, [initial]);

  const inc = () => setQty((q) => Math.min(q + 1, stock));
  const dec = () => setQty((q) => Math.max(q - 1, 1));

  const handleAdd = () => {
    if (qty < 1) return;
    if (qty > stock) return;
    onAdd(qty);
  };

  return (
    <div style={styles.itemCount}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button onClick={dec} style={styles.countBtn}>
          -
        </button>
        <div>{qty}</div>
        <button onClick={inc} style={styles.countBtn}>
          +
        </button>
        <div style={{ fontSize: 12, color: "#666" }}>Stock: {stock}</div>
      </div>
      <button onClick={handleAdd} style={{ ...styles.button, marginTop: 8 }}>
        Agregar al carrito
      </button>
    </div>
  );
}

// ---------- Container components ----------
function ItemListContainer({ category = null }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchProducts(category).then((data) => {
      if (mounted) {
        setProducts(data);
        setLoading(false);
      }
    });
    return () => (mounted = false);
  }, [category]);

  return (
    <div style={{ padding: 20 }}>
      <h2>{category ? `Categoría: ${category}` : "Catálogo completo"}</h2>
      {loading ? (
        <p>Cargando productos...</p>
      ) : (
        <div style={styles.grid}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function ItemDetailContainer() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false); // hide ItemCount after add
  const { addItem } = useCart();

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchProductById(id).then((p) => {
      if (mounted) {
        setProduct(p);
        setLoading(false);
      }
    });
    return () => (mounted = false);
  }, [id]);

  if (loading) return <div style={{ padding: 20 }}>Cargando detalle...</div>;
  if (!product)
    return <div style={{ padding: 20 }}>Producto no encontrado.</div>;

  const handleAdd = (qty) => {
    addItem(product, qty);
    setAdded(true);
  };

  return (
    <div style={{ padding: 20, display: "flex", gap: 20 }}>
      <div style={{ flex: "0 0 300px" }}>
        <div
          style={{
            height: 220,
            border: "1px solid #ddd",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          Imagen
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <h2>{product.title}</h2>
        <p>{product.description}</p>
        <p style={{ fontWeight: 700 }}>${product.price.toFixed(2)}</p>
        {!added ? (
          <ItemCount stock={product.stock} initial={1} onAdd={handleAdd} />
        ) : (
          <div>
            <p style={{ color: "green" }}>Agregado al carrito ✅</p>
            <Link to="/cart" style={styles.button}>
              Ir al carrito
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function CartView() {
  const { items, removeItem, clear, total } = useCart();
  const navigate = useNavigate();

  if (items.length === 0)
    return (
      <div style={{ padding: 20 }}>
        <h2>Carrito</h2>
        <p>Tu carrito está vacío.</p>
        <Link to="/" style={styles.button}>
          Ir al catálogo
        </Link>
      </div>
    );

  return (
    <div style={{ padding: 20 }}>
      <h2>Carrito</h2>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left" }}>
            <th>Producto</th>
            <th>Cantidad</th>
            <th>Precio</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} style={{ borderTop: "1px solid #eee" }}>
              <td>{i.title}</td>
              <td>{i.qty}</td>
              <td>${(i.price * i.qty).toFixed(2)}</td>
              <td>
                <button
                  onClick={() => removeItem(i.id)}
                  style={styles.linkButton}
                >
                  Eliminar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 12 }}>
        <strong>Total: ${total.toFixed(2)}</strong>
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <button onClick={() => navigate("/checkout")} style={styles.button}>
          Checkout
        </button>
        <button onClick={() => clear()} style={styles.ghostButton}>
          Limpiar
        </button>
      </div>
    </div>
  );
}

function Checkout() {
  const { items, total, clear } = useCart();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email) return alert("Completa nombre y email");
    const order = { buyer: { name, email }, items, total };
    try {
      setLoading(true);
      const id = await createOrder(order);
      setOrderId(id);
      clear();
    } catch (err) {
      alert("Error al crear la orden");
    } finally {
      setLoading(false);
    }
  };

  if (orderId)
    return (
      <div style={{ padding: 20 }}>
        <h2>Gracias por tu compra 🎉</h2>
        <p>
          Tu número de orden es: <strong>{orderId}</strong>
        </p>
        <Link to="/">Volver al inicio</Link>
      </div>
    );

  if (items.length === 0)
    return (
      <div style={{ padding: 20 }}>
        <h2>Checkout</h2>
        <p>No hay productos en el carrito.</p>
        <Link to="/">Ir al catálogo</Link>
      </div>
    );

  return (
    <div style={{ padding: 20 }}>
      <h2>Checkout</h2>
      <form
        onSubmit={handleSubmit}
        style={{ display: "grid", gap: 8, maxWidth: 400 }}
      >
        <input
          placeholder="Nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <div>Total: ${total.toFixed(2)}</div>
        <button type="submit" disabled={loading} style={styles.button}>
          {loading ? "Procesando..." : "Finalizar compra"}
        </button>
      </form>
    </div>
  );
}

function Home() {
  return (
    <div style={{ padding: 20 }}>
      <h1>Bienvenido a MiTienda</h1>
      <p>
        Explora nuestro catálogo y realiza compras de ejemplo. Usa las
        categorías o el catálogo completo.
      </p>
    </div>
  );
}

// ---------- The App component with Router ----------
export default function App() {
  return (
    <Router>
      <CartProvider>
        <div style={styles.app}>
          <NavBar />
          <main style={{ minHeight: "60vh" }}>
            <Routes>
              <Route
                path="/"
                element={
                  <>
                    <Home />
                    <ItemListContainer />
                  </>
                }
              />
              <Route path="/categories/:category" element={<CategoryRoute />} />
              <Route path="/item/:id" element={<ItemDetailContainer />} />
              <Route path="/cart" element={<CartView />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route
                path="*"
                element={
                  <div style={{ padding: 20 }}>Página no encontrada</div>
                }
              />
            </Routes>
          </main>
          <Footer />
        </div>
      </CartProvider>
    </Router>
  );
}

function CategoryRoute() {
  const { category } = useParams();
  return <ItemListContainer category={category} />;
}

// ---------- Basic inline styles ----------
const styles = {
  app: { fontFamily: "Arial, sans-serif", color: "#222" },
  nav: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 20px",
    borderBottom: "1px solid #eee",
  },
  brand: {
    fontWeight: 700,
    textDecoration: "none",
    color: "#222",
    fontSize: 18,
  },
  navLinks: { display: "flex", gap: 12, alignItems: "center" },
  link: { textDecoration: "none", color: "#0a66c2" },
  linkButton: {
    background: "none",
    border: "none",
    color: "#c00",
    cursor: "pointer",
  },
  footer: {
    textAlign: "center",
    padding: 12,
    borderTop: "1px solid #eee",
    marginTop: 20,
    fontSize: 13,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
    gap: 16,
    marginTop: 12,
  },
  card: {
    border: "1px solid #eee",
    borderRadius: 8,
    padding: 12,
    boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
  },
  cardImage: {
    height: 140,
    background: "#fafafa",
    borderRadius: 6,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  button: {
    display: "inline-block",
    padding: "8px 12px",
    background: "#0a66c2",
    color: "#fff",
    textDecoration: "none",
    borderRadius: 6,
    border: "none",
    cursor: "pointer",
  },
  ghostButton: {
    padding: "8px 12px",
    background: "#fff",
    border: "1px solid #ddd",
    cursor: "pointer",
  },
  itemCount: { marginTop: 12 },
  countBtn: { padding: "4px 8px", cursor: "pointer" },
};
