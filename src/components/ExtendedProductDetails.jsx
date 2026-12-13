import {
  ArrowUpRight,
  BatteryCharging,
  ScanLine,
  PackageCheck,
} from "lucide-react";
import { CONFIG } from "../config";
import { conditionGroup } from "../lib/condition";
export default function ExtendedProductDetails({ product }) {
  if (
    product.category !== "Mobile" ||
    conditionGroup(product.Condition) !== "preowned"
  )
    return null;
  const message = encodeURIComponent(
    `Hi Laaba Phones! Before buying ${product.Product_Name}, could you confirm battery health, any repairs, included accessories and warranty?`,
  );
  const checks = [
    [
      BatteryCharging,
      "Battery & everyday use",
      product.Battery_Health
        ? `Listed battery health: ${product.Battery_Health}. Ask for a current screenshot and check charging performance.`
        : "Ask for the current battery health, charging performance and any battery replacement history.",
    ],
    [
      ScanLine,
      "Condition & repair history",
      product.Repair_History ||
        "Ask about previous repairs and test the display, cameras, speakers, buttons and biometric unlock on the exact device.",
    ],
    [
      PackageCheck,
      "What comes with it",
      product.Included_Accessories ||
        "Confirm the included box, cable, charger and accessories. Contents can differ between pre-owned devices.",
    ],
  ];
  return (
    <section className="lp-inspection">
      <div className="lp-section-heading">
        <div>
          <span className="lp-kicker">YOUR PRE-OWNED BUYING CHECKLIST</span>
          <h2>
            Know the phone.
            <br />
            Love the upgrade.
          </h2>
        </div>
        <p>
          A few details make all the difference. Confirm these with our team
          before making this device yours.
        </p>
      </div>
      <div className="lp-trust-grid">
        {checks.map(([Icon, title, copy], i) => (
          <article key={title}>
            <div>
              <Icon size={27} />
              <span>0{i + 1}</span>
            </div>
            <h3>{title}</h3>
            <p>{copy}</p>
          </article>
        ))}
      </div>
      <a
        className="lp-button dark"
        href={`https://wa.me/${CONFIG.whatsapp}?text=${message}`}
        target="_blank"
        rel="noreferrer"
      >
        Ask about this device <ArrowUpRight size={18} />
      </a>
    </section>
  );
}
