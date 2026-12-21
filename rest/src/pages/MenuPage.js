import { useEffect, useState, useMemo, useRef, forwardRef } from "react";
import { useParams } from "react-router-dom";
import HTMLFlipBook from "react-pageflip";
import { API_BASE } from "../api/config";

const serif = { fontFamily: "Georgia, serif" };

const Page = forwardRef(({ children, number }, ref) => (
  <div ref={ref} className="bg-black text-white overflow-hidden border border-yellow-900/40">
    <div className="relative w-full h-full px-5 py-6" style={serif}>
      {children}
      {number ? (
        <span className="absolute bottom-3 right-5 text-yellow-600 text-xs">{number}</span>
      ) : null}
    </div>
  </div>
));

function MenuPage() {
  const { clientCode } = useParams();
  const [items, setItems] = useState([]);
  const [company, setCompany] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wide, setWide] = useState(window.innerWidth >= 900);
  const bookRef = useRef(null);

  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const base = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&client_code=${encodeURIComponent(clientCode)}`;
        const [ir, cr] = await Promise.all([
          fetch(`${base}&table=items&transac=get`),
          fetch(`${base}&table=company&transac=get`),
        ]);
        const idata = await ir.json();
        const cdata = await cr.json();
        setItems(Array.isArray(idata) ? idata : idata.data || []);
        if (cdata?.status === "ok" && cdata.data?.length > 0) {
          setCompany(cdata.data[0].company_name || "");
        }
      } catch (e) {
        console.error(e);
        setError("Menu load avvaledu. Malli try cheyyandi.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [clientCode]);

  // One service type only (same dish exists for Dine In, Swiggy, Zomato...)
  const menuItems = useMemo(() => {
    const active = items.filter((i) => String(i.item_status) === "1");
    const types = [...new Set(active.map((i) => i.service_type_name))];
    const pick = types.find((t) => /dine/i.test(t || "")) || types[0];
    const seen = new Set();
    return active
      .filter((i) => i.service_type_name === pick)
      .filter((i) => {
        const k = `${i.group}|${i.item_name}`.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  }, [items]);

  const PER_PAGE = wide ? 11 : 9;

  const pages = useMemo(() => {
    const groups = [...new Set(menuItems.map((i) => i.group).filter(Boolean))].sort();
    const out = [];
    groups.forEach((g) => {
      const list = menuItems.filter((i) => i.group === g);
      for (let n = 0; n < list.length; n += PER_PAGE) {
        out.push({ group: g, list: list.slice(n, n + PER_PAGE), more: n > 0 });
      }
    });
    return out;
  }, [menuItems, PER_PAGE]);

  if (loading) return <div className="min-h-screen bg-black text-yellow-600 p-6 text-center">Loading menu...</div>;
  if (error) return <div className="min-h-screen bg-black text-red-400 p-6 text-center">{error}</div>;
  if (pages.length === 0) return <div className="min-h-screen bg-black text-gray-400 p-6 text-center">No items found</div>;

  // cover + pages (+ blank if needed) + back cover  => even count
    const blankPages = (pages.length + 2) % 2 === 1 ? [<Page key="blank" />] : [];

  return (
    <div className="min-h-screen bg-neutral-900 flex flex-col items-center justify-center px-2 py-4 select-none">
      <div className="flex items-center w-full max-w-5xl justify-center gap-2">
        <button
          onClick={() => bookRef.current?.pageFlip().flipPrev()}
          className="hidden md:flex shrink-0 w-12 h-12 rounded-full bg-black text-white items-center justify-center text-2xl"
        >
          ‹
        </button>

        <div className="w-full">
          <HTMLFlipBook
            key={wide ? "wide" : "narrow"}
            ref={bookRef}
            width={500}
            height={720}
            size="stretch"
            minWidth={300}
            maxWidth={560}
            minHeight={460}
            maxHeight={820}
            showCover={true}
            usePortrait={true}
            mobileScrollSupport={true}
            maxShadowOpacity={0.6}
            flippingTime={800}
            className="mx-auto"
          >
            <Page>
              <div className="h-full flex flex-col items-center justify-center text-center">
                <h1 className="text-yellow-600 text-3xl tracking-widest uppercase">{company}</h1>
                <div className="flex items-center gap-2 my-5">
                  <span className="h-px w-16 bg-yellow-700" />
                  <span className="w-2 h-2 rounded-full bg-yellow-600" />
                  <span className="h-px w-16 bg-yellow-700" />
                </div>
                <p className="text-yellow-500 text-xl tracking-[0.4em]">MENU</p>
                <p className="text-gray-500 text-xs mt-10">Swipe / click to turn the page</p>
              </div>
            </Page>

            {pages.map((p, idx) => (
              <Page key={idx} number={idx + 1}>
                <h2 className="text-center text-yellow-600 text-xl font-semibold tracking-widest uppercase">
                  {p.group}
                  {p.more ? " (contd.)" : ""}
                </h2>
                <div className="flex items-center justify-center gap-2 mt-2 mb-4">
                  <span className="h-px w-14 bg-yellow-700" />
                  <span className="w-2 h-2 rounded-full bg-yellow-600" />
                  <span className="h-px w-14 bg-yellow-700" />
                </div>
                {p.list.map((i) => (
                  <div key={i.id} className="flex justify-between gap-3 py-2 border-b border-gray-800 text-sm">
                    <span>{i.item_name}</span>
                    <span className="text-yellow-500 whitespace-nowrap">
                      ₹{Number(i.item_price).toFixed(2)}
                    </span>
                  </div>
                ))}
              </Page>
            ))}

             {blankPages}

            <Page>
              <div className="h-full flex items-center justify-center text-center">
                <p className="text-yellow-600 text-2xl tracking-widest uppercase">Thank You</p>
              </div>
            </Page>
          </HTMLFlipBook>
        </div>

        <button
          onClick={() => bookRef.current?.pageFlip().flipNext()}
          className="hidden md:flex shrink-0 w-12 h-12 rounded-full bg-black text-white items-center justify-center text-2xl"
        >
          ›
        </button>
      </div>

      <div className="flex md:hidden gap-6 mt-4">
        <button onClick={() => bookRef.current?.pageFlip().flipPrev()} className="w-12 h-12 rounded-full bg-black text-white text-2xl">‹</button>
        <button onClick={() => bookRef.current?.pageFlip().flipNext()} className="w-12 h-12 rounded-full bg-black text-white text-2xl">›</button>
      </div>
    </div>
  );
}

export default MenuPage;