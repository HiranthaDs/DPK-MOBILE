import { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Search, ShoppingBag, Menu, X, ArrowUpRight } from "lucide-react";
import { useCart } from "../context/CartContext";
export function StoreBrand() {
  return (
    <span className="laaba-brand">
      <img
        src="/laaba-logo.png"
        alt="Laaba Phones logo"
        width="48"
        height="48"
      />
      <span>
        <strong>
          laaba<span>phones.</span>
        </strong>
        <small>GAMPAHA · SRI LANKA</small>
      </span>
    </span>
  );
}
export default function StoreHeader() {
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <>
      <div className="lp-announcement">
        <span>A smarter way to upgrade. Discover pre-owned at Laaba.</span>
        <a href="tel:0779019714">
          Talk to us <ArrowUpRight size={13} />
        </a>
      </div>
      <header className="lp-header">
        <div className="shell lp-header-row">
          <Link to="/" aria-label="Laaba Phones home">
            <StoreBrand />
          </Link>
          <nav
            className={open ? "lp-nav is-open" : "lp-nav"}
            aria-label="Main navigation"
          >
            <NavLink to="/phones?condition=preowned">Pre-owned phones</NavLink>
            <NavLink to="/shop">Shop all</NavLink>
            <Link to="/#why-laaba">Why Laaba</Link>
            <Link to="/#reviews">Reviews</Link>
            <NavLink to="/about">Visit us</NavLink>
          </nav>
          <div className="lp-header-actions">
            <Link to="/shop" aria-label="Search products">
              <Search size={21} />
            </Link>
            <Link to="/cart" aria-label={`Shopping bag, ${count} items`}>
              <ShoppingBag size={21} />
              <span>{count}</span>
            </Link>
            <button
              className="lp-menu-button"
              onClick={() => setOpen(!open)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <form
          className="lp-search shell"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/shop?q=${encodeURIComponent(query)}`);
          }}
        >
          <Search size={17} />
          <input
            type="search"
            aria-label="Search phones and accessories"
            placeholder="Find your next phone. Search model, brand or storage…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button>
            Search <ArrowUpRight size={16} />
          </button>
        </form>
      </header>
    </>
  );
}
