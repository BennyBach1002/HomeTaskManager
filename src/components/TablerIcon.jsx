const iconClasses = {
  "alert-circle": "icon-[tabler--alert-circle]",
  "arrow-back-up": "icon-[tabler--arrow-back-up]",
  "arrow-left": "icon-[tabler--arrow-left]",
  basket: "icon-[tabler--basket]",
  bell: "icon-[tabler--bell]",
  bolt: "icon-[tabler--bolt]",
  "calendar-stats": "icon-[tabler--calendar-stats]",
  "circle-check": "icon-[tabler--circle-check]",
  "circle-minus": "icon-[tabler--circle-minus]",
  check: "icon-[tabler--check]",
  "chevron-right": "icon-[tabler--chevron-right]",
  clock: "icon-[tabler--clock]",
  droplet: "icon-[tabler--droplet]",
  "eye-off": "icon-[tabler--eye-off]",
  eye: "icon-[tabler--eye]",
  file: "icon-[tabler--file]",
  fingerprint: "icon-[tabler--fingerprint]",
  history: "icon-[tabler--history]",
  home: "icon-[tabler--home]",
  "home-2": "icon-[tabler--home-2]",
  "list-details": "icon-[tabler--list-details]",
  "loader-2": "icon-[tabler--loader-2]",
  lock: "icon-[tabler--lock]",
  login: "icon-[tabler--login]",
  mail: "icon-[tabler--mail]",
  moon: "icon-[tabler--moon]",
  pencil: "icon-[tabler--pencil]",
  plus: "icon-[tabler--plus]",
  printer: "icon-[tabler--printer]",
  "rosette-check": "icon-[tabler--rosette-discount-check]",
  send: "icon-[tabler--send]",
  share: "icon-[tabler--share]",
  "sort-descending": "icon-[tabler--sort-descending]",
  sparkles: "icon-[tabler--sparkles]",
  sun: "icon-[tabler--sun]",
  "user-circle": "icon-[tabler--user-circle]",
  "user-minus": "icon-[tabler--user-minus]",
  "user-plus": "icon-[tabler--user-plus]",
  "trending-down": "icon-[tabler--trending-down]",
  "trending-up": "icon-[tabler--trending-up]",
  route: "icon-[tabler--route]",
  paw: "icon-[tabler--paw]",
  receipt: "icon-[tabler--receipt]",
  tool: "icon-[tabler--tool]",
  trash: "icon-[tabler--trash]",
  users: "icon-[tabler--users]",
  wallet: "icon-[tabler--wallet]",
  x: "icon-[tabler--x]",
};

function TablerIcon({ icon, className = "", ...props }) {
  return (
    <span
      className={`${iconClasses[icon] ?? ""} inline-block shrink-0 ${className}`}
      aria-hidden={props["aria-label"] ? undefined : true}
      {...props}
    />
  );
}

export default TablerIcon;
