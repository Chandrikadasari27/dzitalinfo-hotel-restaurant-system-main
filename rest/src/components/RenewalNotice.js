import { ADMIN_CONTACT } from "../utils/renewal";

const fmt = (d) => {
  if (!d || String(d).startsWith("0000")) return "-";
  return new Date(d).toLocaleDateString("en-IN");
};

function RenewalNotice({ info, company, onClose, closeLabel = "OK" }) {
  if (!info) return null;

  let title = "";
  let message = "";
  let head = "bg-amber-500";

  if (info.state === "reminder") {
    title = "Renewal Reminder";
    message =
      info.daysLeft === 0
        ? "Your subscription expires today. Please renew to avoid interruption."
        : `Your subscription expires in ${info.daysLeft} day(s). Please renew soon.`;
  } else if (info.state === "grace") {
    title = "Subscription Expired";
    head = "bg-orange-600";
    message = `Your subscription expired ${info.expiredDays} day(s) ago. Orders will keep working for ${info.graceLeft} more day(s). Please contact administration to renew.`;
  } else if (info.state === "blocked") {
    title = "Subscription Expired";
    head = "bg-red-600";
    message =
      "Your grace period is over. Ordering is disabled. Please contact administration to renew.";
  } else {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-[200] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden text-black">
        <div className={`${head} text-white px-5 py-3 font-extrabold text-lg`}>
          {title}
        </div>

        <div className="p-5 space-y-3">
          <p className="text-sm text-gray-800">{message}</p>

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-gray-500">Purchase Date</span>
              <strong>{fmt(company?.date_of_purchase)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Renewal Date</span>
              <strong>{fmt(company?.date_of_renewal)}</strong>
            </div>
          
          </div>

          <a
            href={`tel:+91${ADMIN_CONTACT}`}
            className="block text-center font-bold text-blue-700"
          >
            📞 Contact Administration: +91 {ADMIN_CONTACT}
          </a>

          <button
            onClick={onClose}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-extrabold"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default RenewalNotice;