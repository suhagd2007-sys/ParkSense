import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Bell, Car, Check,
  CheckCircle2, ChevronDown, Clock3, CloudRain, Droplets, LayoutDashboard,
  MapPin, ParkingCircle, Plus, RefreshCw, Search, ShieldCheck, SlidersHorizontal,
  Sparkles, Trash2, Waves, X, Zap
} from "lucide-react";

type SlotStatus = "Available" | "Occupied" | "Reserved" | "Flood blocked";
type VehicleType = "Car" | "Bike" | "SUV";
type Slot = { id: number; status: SlotStatus; type: VehicleType | "Any"; zone: string; vehicle?: string; reservedUntil?: string };
type Booking = { id: string; slotId: number; vehicle: string; vehicleType: VehicleType; hours: number; createdAt: string };
type Notice = { id: number; title: string; message: string; kind: "success" | "warning" | "info"; time: string };
type State = { slots: Slot[]; bookings: Booking[]; rainfall: number; water: number; rainThreshold: number; waterThreshold: number; notices: Notice[] };

const STORAGE_KEY = "parksense-demo-v1";
const initialSlots: Slot[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  status: ([2, 5, 9, 14, 18].includes(i + 1) ? "Occupied" : [7, 16].includes(i + 1) ? "Reserved" : "Available") as SlotStatus,
  type: i % 5 === 0 ? "SUV" : i % 3 === 0 ? "Bike" : "Any",
  zone: i < 10 ? "A" : "B",
  vehicle: [2, 5, 9, 14, 18].includes(i + 1) ? ["KA03MN2481", "KA05AB1024", "KA51CD7788", "KA01EF3344", "KA03GH9087"][[2,5,9,14,18].indexOf(i + 1)] : undefined
}));
const initialState: State = {
  slots: initialSlots, bookings: [], rainfall: 12, water: 4, rainThreshold: 50, waterThreshold: 15,
  notices: [{ id: 1, title: "Welcome to ParkSense", message: "Demo environment is ready. All readings are simulated.", kind: "info", time: "Just now" }]
};
function loadState(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...initialState, ...JSON.parse(raw) };
  } catch { /* use fresh demo state */ }
  return initialState;
}
const fmt = (n: number) => String(n).padStart(2, "0");

export default function App() {
  const [data, setData] = useState<State>(loadState);
  const [page, setPage] = useState("Dashboard");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [vehicle, setVehicle] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("Car");
  const [duration, setDuration] = useState(2);
  const [bookingError, setBookingError] = useState("");
  const [recommendType, setRecommendType] = useState<VehicleType | "All">("All");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [adminSlot, setAdminSlot] = useState("1");
  const [adminStatus, setAdminStatus] = useState<SlotStatus>("Occupied");

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);
  const counts = useMemo(() => ({
    total: data.slots.length,
    available: data.slots.filter(s => s.status === "Available").length,
    occupied: data.slots.filter(s => s.status === "Occupied").length,
    reserved: data.slots.filter(s => s.status === "Reserved").length,
    blocked: data.slots.filter(s => s.status === "Flood blocked").length
  }), [data.slots]);
  const risk = data.water >= data.waterThreshold ? "High" : data.rainfall >= data.rainThreshold ? "Moderate" : data.water >= data.waterThreshold * .65 || data.rainfall >= data.rainThreshold * .65 ? "Watch" : "Low";
  const riskColor = risk === "High" ? "red" : risk === "Moderate" ? "orange" : risk === "Watch" ? "yellow" : "green";
  const selectedSlot = data.slots.find(s => s.id === selected) ?? null;
  const filteredSlots = data.slots.filter(s => (filter === "All" || s.status === filter) && String(s.id).includes(search));
  const recommendations = data.slots.filter(s => s.status === "Available" && (recommendType === "All" || s.type === "Any" || s.type === recommendType)).slice(0, 5);

  function notify(title: string, message: string, kind: Notice["kind"] = "info") {
    setData(d => ({ ...d, notices: [{ id: Date.now(), title, message, kind, time: "Just now" }, ...d.notices].slice(0, 12) }));
  }
  function updateSlot(id: number, status: SlotStatus, vehicleNumber?: string) {
    setData(d => ({ ...d, slots: d.slots.map(s => s.id === id ? { ...s, status, vehicle: vehicleNumber ?? (status === "Available" || status === "Flood blocked" ? undefined : s.vehicle) } : s) }));
  }
  function setWater(value: number) {
    const safeValue = Math.max(0, Math.min(50, value));
    setData(d => {
      const blocked = safeValue >= d.waterThreshold;
      const nextSlots = d.slots.map(s => {
        if (blocked && s.status === "Available") return { ...s, status: "Flood blocked" as SlotStatus };
        if (!blocked && s.status === "Flood blocked") return { ...s, status: "Available" as SlotStatus };
        return s;
      });
      return { ...d, water: safeValue, slots: nextSlots };
    });
    if (safeValue >= data.waterThreshold) notify("Flood warning", `Water depth is ${safeValue} cm. Available spaces have been blocked for safety.`, "warning");
    else if (data.water >= data.waterThreshold) notify("Flood risk reduced", "Water is below the configured threshold. Previously blocked slots are available again.", "success");
  }
  function setRain(value: number) {
    const safeValue = Math.max(0, Math.min(200, value));
    setData(d => ({ ...d, rainfall: safeValue }));
    if (safeValue >= data.rainThreshold) notify("Heavy rainfall alert", `Simulated rainfall reached ${safeValue} mm. Monitor water depth.`, "warning");
  }
  function bookSlot(slotId: number) {
    setBookingError("");
    const normalized = vehicle.toUpperCase().replace(/\s/g, "");
    if (!/^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$/.test(normalized)) { setBookingError("Enter a valid vehicle number (example: KA03MN2481)."); return; }
    if (duration < 1 || duration > 12) { setBookingError("Duration must be between 1 and 12 hours."); return; }
    const slot = data.slots.find(s => s.id === slotId);
    if (!slot || slot.status !== "Available") { setBookingError("This slot is no longer available. Please choose another slot."); return; }
    if (data.water >= data.waterThreshold) { setBookingError("Booking is disabled because the flood threshold has been reached."); return; }
    const booking: Booking = { id: `PS-${Date.now().toString().slice(-6)}`, slotId, vehicle: normalized, vehicleType, hours: duration, createdAt: new Date().toLocaleString() };
    setData(d => ({ ...d, bookings: [booking, ...d.bookings], slots: d.slots.map(s => s.id === slotId ? { ...s, status: "Reserved", vehicle: normalized, reservedUntil: `${duration} hour(s)` } : s) }));
    notify("Reservation confirmed", `${normalized} reserved slot ${fmt(slotId)} for ${duration} hour(s).`, "success");
    setShowBooking(false); setVehicle(""); setSelected(null);
  }
  function cancelBooking(id: string) {
    const booking = data.bookings.find(b => b.id === id);
    if (!booking) return;
    setData(d => ({ ...d, bookings: d.bookings.filter(b => b.id !== id), slots: d.slots.map(s => s.id === booking.slotId ? { ...s, status: "Available", vehicle: undefined, reservedUntil: undefined } : s) }));
    notify("Reservation cancelled", `Booking ${id} has been cancelled.`, "info");
  }
  function resetDemo() {
    setData({ ...initialState, notices: [{ id: Date.now(), title: "Demo reset", message: "All values have been restored to the original demo state.", kind: "success", time: "Just now" }] });
    setSelected(null); setFilter("All"); setSearch("");
  }

  const nav = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Parking map", icon: ParkingCircle },
    { name: "Flood monitor", icon: Waves },
    { name: "Bookings", icon: Car },
    { name: "Admin panel", icon: SlidersHorizontal }
  ];
  const statusClass = (s: SlotStatus) => s === "Available" ? "available" : s === "Occupied" ? "occupied" : s === "Reserved" ? "reserved" : "blocked";

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><ParkingCircle size={23}/></div><div><b>ParkSense</b><small>SMART MOBILITY</small></div></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map(item => <button key={item.name} className={`nav-item ${page === item.name ? "active" : ""}`} onClick={() => setPage(item.name)}><item.icon size={18}/><span>{item.name}</span>{page === item.name && <span className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="simulation-card"><div className="sim-icon"><Activity size={17}/></div><b>Simulation mode</b><p>All parking and weather data is generated locally.</p><span><i/> SYSTEM ONLINE</span></div>
        <div className="profile"><div className="avatar">PS</div><div><b>Project Admin</b><small>Engineering Demo</small></div><ChevronDown size={16}/></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><div className="brand-mark"><ParkingCircle size={20}/></div><b>ParkSense</b></div>
        <div className="breadcrumb">Workspace <span>/</span> <b>{page}</b></div>
        <div className="top-actions">
          <span className="live-pill"><i/> DEMO LIVE</span>
          <button className="icon-button notification-button" onClick={() => setNoticeOpen(!noticeOpen)} aria-label="Notifications"><Bell size={19}/>{data.notices.length > 0 && <em>{data.notices.length}</em>}</button>
          {noticeOpen && <div className="notification-popover"><div className="popover-head"><b>Notifications</b><button onClick={() => setNoticeOpen(false)}><X size={16}/></button></div>{data.notices.slice(0, 5).map(n => <div className="notice-row" key={n.id}><span className={`notice-icon ${n.kind}`}><Bell size={15}/></span><div><b>{n.title}</b><p>{n.message}</p><small>{n.time}</small></div></div>)}</div>}
        </div>
      </header>

      <div className="content">
        {page === "Dashboard" && <>
          <div className="page-heading"><div><div className="eyebrow">OVERVIEW</div><h1>Parking dashboard</h1><p>Monitor parking availability and environmental safety in one place.</p></div><button className="button secondary" onClick={resetDemo}><RefreshCw size={15}/> Reset demo</button></div>
          <div className="stats-grid">
            <Stat title="Total spaces" value={counts.total} icon={<ParkingCircle/>} tone="blue" detail="Across Zone A & B"/>
            <Stat title="Available" value={counts.available} icon={<CheckCircle2/>} tone="green" detail="Ready to reserve"/>
            <Stat title="Occupied" value={counts.occupied} icon={<Car/>} tone="navy" detail="Currently in use"/>
            <Stat title="Reserved" value={counts.reserved} icon={<Clock3/>} tone="orange" detail="Booked spaces"/>
          </div>
          <div className="dashboard-grid">
            <section className="panel occupancy-panel"><div className="panel-heading"><div><h2>Parking occupancy</h2><p>Live distribution of all parking spaces</p></div><span className="tiny-live"><i/> LIVE</span></div>
              <div className="occupancy-body"><div className="donut-wrap"><div className="donut" style={{background:`conic-gradient(#16a36a 0 ${counts.available/counts.total*100}%, #315bd6 ${counts.available/counts.total*100}% ${(counts.available+counts.occupied)/counts.total*100}%, #f59e0b ${(counts.available+counts.occupied)/counts.total*100}% ${(counts.available+counts.occupied+counts.reserved)/counts.total*100}%, #e45c5c ${(counts.available+counts.occupied+counts.reserved)/counts.total*100}% 100%)`}}><div><strong>{Math.round((counts.occupied+counts.reserved)/counts.total*100)}%</strong><small>IN USE</small></div></div></div>
                <div className="legend">{[["Available",counts.available,"green"],["Occupied",counts.occupied,"blue"],["Reserved",counts.reserved,"orange"],["Flood blocked",counts.blocked,"red"]].map(([name,val,color])=><div className="legend-row" key={String(name)}><span><i className={`legend-dot ${color}`}/>{name}</span><b>{val}</b></div>)}</div></div>
              <div className="occupancy-footer"><span>Capacity utilization</span><b>{Math.round((counts.occupied+counts.reserved)/counts.total*100)}%</b></div><div className="progress"><i style={{width:`${(counts.occupied+counts.reserved)/counts.total*100}%`}}/></div>
            </section>
            <section className="panel environment-panel"><div className="panel-heading"><div><h2>Environmental status</h2><p>Simulated weather and water readings</p></div><span className={`risk-tag ${riskColor}`}>{risk} risk</span></div>
              <div className="env-metrics"><div className="env-metric"><div className="metric-icon rain"><CloudRain size={20}/></div><div><small>Rainfall</small><strong>{data.rainfall} <small>mm</small></strong><span>Simulated reading</span></div></div><div className="env-metric"><div className="metric-icon water"><Droplets size={20}/></div><div><small>Water depth</small><strong>{data.water} <small>cm</small></strong><span>Simulated reading</span></div></div></div>
              <div className={`safety-message ${riskColor}`}><ShieldCheck size={18}/><div><b>{risk === "High" ? "Safety action required" : risk === "Low" ? "Conditions look safe" : "Monitor conditions"}</b><p>{risk === "High" ? "Flood threshold reached. New reservations are restricted." : "Continue monitoring the simulated conditions."}</p></div></div>
              <button className="text-link" onClick={() => setPage("Flood monitor")}>View flood monitor <ArrowUpRight size={15}/></button>
            </section>
          </div>
          <div className="bottom-grid"><section className="panel"><div className="panel-heading"><div><h2>Parking overview</h2><p>Quick view of all 20 spaces</p></div><button className="text-link" onClick={() => setPage("Parking map")}>View map <ArrowUpRight size={15}/></button></div><MiniMap slots={data.slots} onSelect={id => {setSelected(id);setPage("Parking map");}}/></section>
            <section className="panel"><div className="panel-heading"><div><h2>Smart recommendations</h2><p>Available and flood-safe spaces</p></div><div className="recommend-tools"><select aria-label="Filter recommendations by vehicle type" value={recommendType} onChange={e=>setRecommendType(e.target.value as VehicleType | "All")}><option>All</option><option>Car</option><option>Bike</option><option>SUV</option></select><Sparkles size={18} className="sparkle"/></div></div><div className="recommend-list">{recommendations.slice(0,4).map(s=><div className="recommend-row" key={s.id}><div className="slot-mini">P{fmt(s.id)}</div><div><b>Parking slot {fmt(s.id)}</b><small>Zone {s.zone} · {s.type === "Any" ? "All vehicles" : s.type}</small></div><span className="safe-label"><Check size={13}/> Safe</span></div>)}{recommendations.length===0&&<Empty text="No safe spaces currently available."/>}</div></section></div>
        </>}

        {page === "Parking map" && <>
          <div className="page-heading"><div><div className="eyebrow">PARKING MANAGEMENT</div><h1>Interactive parking map</h1><p>Select a space to view its details, or filter by current status.</p></div><button className="button primary" onClick={() => {setSelected(null);setShowBooking(true);}}><Plus size={16}/> New reservation</button></div>
          <div className="stats-strip"><span><b>{counts.available}</b> Available</span><span><b>{counts.occupied}</b> Occupied</span><span><b>{counts.reserved}</b> Reserved</span><span><b>{counts.blocked}</b> Flood blocked</span></div>
          <section className="panel map-panel"><div className="map-toolbar"><div className="filter-tabs">{["All","Available","Occupied","Reserved","Flood blocked"].map(f=><button key={f} className={filter===f?"selected":""} onClick={()=>setFilter(f)}>{f}</button>)}</div><div className="search-box"><Search size={15}/><input placeholder="Find slot number..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
            <div className="map-layout"><div className="parking-lot"><div className="lot-label"><span>ZONE A</span><span>ZONE B</span></div><div className="parking-grid">{filteredSlots.map(s=><button key={s.id} className={`parking-slot ${statusClass(s.status)} ${selected===s.id?"chosen":""}`} onClick={()=>setSelected(s.id)}><span className="slot-number">P{fmt(s.id)}</span>{s.status==="Occupied"?<Car size={18}/>:s.status==="Reserved"?<Clock3 size={17}/>:s.status==="Flood blocked"?<Droplets size={17}/>:<Check size={18}/>}<small>{s.status==="Flood blocked"?"Blocked":s.status}</small></button>)}</div><div className="drive-lane"><ArrowDownRight size={17}/> DRIVEWAY <ArrowDownRight size={17}/></div><div className="map-legend"><span><i className="legend-dot green"/> Available</span><span><i className="legend-dot blue"/> Occupied</span><span><i className="legend-dot orange"/> Reserved</span><span><i className="legend-dot red"/> Flood blocked</span></div></div>
              <aside className="slot-detail">{selectedSlot?<><div className="detail-top"><div><small>SELECTED SPACE</small><h2>Slot P{fmt(selectedSlot.id)}</h2></div><span className={`status-chip ${statusClass(selectedSlot.status)}`}>{selectedSlot.status}</span></div><div className="detail-illustration"><ParkingCircle size={35}/><b>P{fmt(selectedSlot.id)}</b><small>ZONE {selectedSlot.zone}</small></div><div className="detail-fields"><div><span>Status</span><b>{selectedSlot.status}</b></div><div><span>Vehicle category</span><b>{selectedSlot.type}</b></div><div><span>Zone</span><b>Zone {selectedSlot.zone}</b></div>{selectedSlot.vehicle&&<div><span>Vehicle number</span><b>{selectedSlot.vehicle}</b></div>}</div>{selectedSlot.status==="Available"?<button className="button primary full" onClick={()=>setShowBooking(true)}>Reserve this slot <ArrowUpRight size={15}/></button>:<p className="muted-note">This space cannot be reserved in its current state.</p>}</>:<div className="select-prompt"><div className="prompt-icon"><MapPin size={23}/></div><b>Select a parking space</b><p>Choose any numbered slot on the map to see its current status and details.</p></div>}</aside></div>
          </section>
        </>}

        {page === "Flood monitor" && <>
          <div className="page-heading"><div><div className="eyebrow">ENVIRONMENTAL SAFETY</div><h1>Flood monitoring</h1><p>Adjust simulated rainfall and water depth to test safety responses.</p></div><span className="simulated-badge"><Activity size={14}/> SIMULATED DATA</span></div>
          <div className={`flood-banner ${riskColor}`}><div className="flood-banner-icon"><Waves size={25}/></div><div><small>CURRENT FLOOD RISK</small><h2>{risk} risk level</h2><p>{risk==="High"?"Water depth has reached the configured safety threshold.":risk==="Low"?"Current simulated conditions are within the safe range.":"Conditions are approaching the configured warning levels."}</p></div><div className="banner-reading"><b>{data.water} cm</b><small>Water depth</small></div></div>
          <div className="flood-grid"><section className="panel"><div className="panel-heading"><div><h2>Simulated sensor readings</h2><p>Use sliders to change the demo environment</p></div><span className="simulated-badge small">SIMULATED</span></div>
              <div className="control-group"><div className="control-title"><span className="metric-icon rain"><CloudRain size={19}/></span><div><b>Rainfall intensity</b><small>Accumulated rainfall (mm)</small></div><strong>{data.rainfall} mm</strong></div><input className="range rain-range" type="range" min="0" max="200" step="1" value={data.rainfall} onChange={e=>setRain(Number(e.target.value))}/><div className="range-labels"><span>0 mm</span><span>200 mm</span></div></div>
              <div className="control-group"><div className="control-title"><span className="metric-icon water"><Droplets size={19}/></span><div><b>Water depth</b><small>Measured from ground level (cm)</small></div><strong>{data.water} cm</strong></div><input className="range water-range" type="range" min="0" max="50" step="1" value={data.water} onChange={e=>setWater(Number(e.target.value))}/><div className="range-labels"><span>0 cm</span><span>50 cm</span></div></div>
              <div className="threshold-note"><AlertTriangle size={17}/><span>When water depth reaches the configured threshold, available spaces are automatically blocked.</span></div>
            </section>
            <section className="panel"><div className="panel-heading"><div><h2>Safety thresholds</h2><p>Configure warning trigger values</p></div><SlidersHorizontal size={18}/></div>
              <label className="field-label">Rainfall alert threshold (mm)<div className="number-field"><input type="number" min="1" max="200" value={data.rainThreshold} onChange={e=>setData(d=>({...d,rainThreshold:Math.max(1,Math.min(200,Number(e.target.value)||1))}))}/><span>mm</span></div></label>
              <label className="field-label">Water depth safety threshold (cm)<div className="number-field"><input type="number" min="1" max="50" value={data.waterThreshold} onChange={e=>setData(d=>({...d,waterThreshold:Math.max(1,Math.min(50,Number(e.target.value)||1))}))}/><span>cm</span></div></label>
              <div className="threshold-summary"><div><span className="legend-dot orange"/> Rain alert at <b>{data.rainThreshold} mm</b></div><div><span className="legend-dot red"/> Block slots at <b>{data.waterThreshold} cm</b></div></div>
              <div className="blocked-summary"><div className="blocked-icon"><ShieldCheck size={20}/></div><div><b>{counts.blocked} spaces blocked</b><p>Unsafe spaces are excluded from recommendations and new bookings.</p></div></div>
            </section></div>
          <section className="panel"><div className="panel-heading"><div><h2>Flood response log</h2><p>Recent simulated system events</p></div></div><div className="event-list">{data.notices.filter(n=>n.kind==="warning"||n.title.toLowerCase().includes("flood")).slice(0,5).map(n=><div className="event-row" key={n.id}><span className="event-dot"/><div><b>{n.title}</b><p>{n.message}</p></div><small>{n.time}</small></div>)}{data.notices.filter(n=>n.kind==="warning"||n.title.toLowerCase().includes("flood")).length===0&&<Empty text="No flood warnings recorded in this session."/>}</div></section>
        </>}

        {page === "Bookings" && <>
          <div className="page-heading"><div><div className="eyebrow">RESERVATION MANAGEMENT</div><h1>Bookings</h1><p>Review and manage parking reservations in this demo.</p></div><button className="button primary" onClick={()=>{setSelected(null);setShowBooking(true);}}><Plus size={16}/> New booking</button></div>
          <div className="stats-grid compact"><Stat title="Total bookings" value={data.bookings.length} icon={<Car/>} tone="blue" detail="Created in this session"/><Stat title="Reserved spaces" value={counts.reserved} icon={<Clock3/>} tone="orange" detail="Currently held"/><Stat title="Available spaces" value={counts.available} icon={<CheckCircle2/>} tone="green" detail="Ready to book"/></div>
          <section className="panel table-panel"><div className="panel-heading"><div><h2>Reservation history</h2><p>{data.bookings.length} booking(s) recorded locally</p></div></div>{data.bookings.length===0?<Empty text="No reservations yet. Create a booking to see it here."/>:<div className="table-scroll"><table><thead><tr><th>BOOKING ID</th><th>VEHICLE NUMBER</th><th>SLOT</th><th>VEHICLE TYPE</th><th>DURATION</th><th>CREATED</th><th>ACTION</th></tr></thead><tbody>{data.bookings.map(b=><tr key={b.id}><td><b className="booking-id">{b.id}</b></td><td>{b.vehicle}</td><td><b>P{fmt(b.slotId)}</b></td><td>{b.vehicleType}</td><td>{b.hours} hour(s)</td><td>{b.createdAt}</td><td><button className="cancel-button" onClick={()=>cancelBooking(b.id)}><Trash2 size={14}/> Cancel</button></td></tr>)}</tbody></table></div>}</section>
        </>}

        {page === "Admin panel" && <>
          <div className="page-heading"><div><div className="eyebrow">SYSTEM CONFIGURATION</div><h1>Admin controls</h1><p>Manage demo parking operations and simulate vehicle movement.</p></div><button className="button danger-outline" onClick={resetDemo}><RefreshCw size={15}/> Reset all data</button></div>
          <div className="admin-grid"><section className="panel"><div className="panel-heading"><div><h2>Update parking slot</h2><p>Manually change a space's status</p></div><SlidersHorizontal size={18}/></div><label className="field-label">Parking slot<select value={adminSlot} onChange={e=>setAdminSlot(e.target.value)}>{data.slots.map(s=><option value={s.id} key={s.id}>Slot P{fmt(s.id)} – {s.status}</option>)}</select></label><label className="field-label">New status<select value={adminStatus} onChange={e=>setAdminStatus(e.target.value as SlotStatus)}><option>Available</option><option>Occupied</option><option>Reserved</option><option>Flood blocked</option></select></label><button className="button primary full" onClick={()=>{const id=Number(adminSlot);if(adminStatus==="Available"&&data.water>=data.waterThreshold){notify("Action prevented","Cannot mark a slot available while flood threshold is active.","warning");return;}updateSlot(id,adminStatus);notify("Slot updated",`Slot P${fmt(id)} status changed to ${adminStatus}.`,"success");}}>Apply slot update <Check size={15}/></button></section>
            <section className="panel"><div className="panel-heading"><div><h2>Vehicle simulation</h2><p>Simulate entry and exit events</p></div><Car size={19}/></div><p className="admin-description">Choose a slot to simulate a vehicle entering or leaving the parking area.</p><label className="field-label">Select slot<select value={adminSlot} onChange={e=>setAdminSlot(e.target.value)}>{data.slots.map(s=><option value={s.id} key={s.id}>P{fmt(s.id)} – {s.status}</option>)}</select></label><div className="button-row"><button className="button primary" onClick={()=>{const s=data.slots.find(x=>x.id===Number(adminSlot));if(!s||s.status!=="Available"){notify("Entry unavailable","Choose an available slot for vehicle entry.","warning");return;}updateSlot(s.id,"Occupied","KA03MN2481");notify("Vehicle entered",`Vehicle entry simulated at slot P${fmt(s.id)}.`,"success");}}><ArrowDownRight size={16}/> Simulate entry</button><button className="button secondary" onClick={()=>{const s=data.slots.find(x=>x.id===Number(adminSlot));if(!s||s.status!=="Occupied"){notify("Exit unavailable","Choose an occupied slot for vehicle exit.","warning");return;}updateSlot(s.id,"Available");notify("Vehicle exited",`Vehicle exit simulated from slot P${fmt(s.id)}.`,"success");}}><ArrowUpRight size={16}/> Simulate exit</button></div></section></div>
          <section className="panel"><div className="panel-heading"><div><h2>System status</h2><p>Local demo configuration</p></div><span className="risk-tag green">Operational</span></div><div className="system-grid"><div><small>Data storage</small><b>Browser localStorage</b><span>Persistent on this device</span></div><div><small>Parking capacity</small><b>20 spaces</b><span>2 zones · A and B</span></div><div><small>Sensor integration</small><b>Simulation only</b><span>No hardware required</span></div><div><small>External services</small><b>None</b><span>No paid APIs connected</span></div></div></section>
        </>}
        <footer className="footer"><span>© 2026 ParkSense · Engineering Design Thinking Project</span><span><i/> All systems simulated · Local demo</span></footer>
      </div>
    </main>

    {showBooking && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowBooking(false);}}><div className="modal"><div className="modal-head"><div><div className="eyebrow">PARKING RESERVATION</div><h2>Book a parking space</h2></div><button className="icon-button" onClick={()=>setShowBooking(false)}><X size={19}/></button></div>
      <form onSubmit={e=>{e.preventDefault();const available=selectedSlot?.status==="Available"?selectedSlot:data.slots.find(s=>s.status==="Available");if(!available){setBookingError("There are no available spaces to reserve.");return;}bookSlot(available.id);}}>
        <label className="field-label">Parking space<select value={selectedSlot?.status==="Available"?selectedSlot.id:""} onChange={e=>setSelected(Number(e.target.value))} required><option value="" disabled>Choose an available slot</option>{data.slots.filter(s=>s.status==="Available").map(s=><option value={s.id} key={s.id}>P{fmt(s.id)} – Zone {s.zone}</option>)}</select></label>
        <label className="field-label">Vehicle registration number<input value={vehicle} onChange={e=>setVehicle(e.target.value.toUpperCase())} placeholder="e.g. KA03MN2481" maxLength={13} required/></label>
        <div className="form-two"><label className="field-label">Vehicle type<select value={vehicleType} onChange={e=>setVehicleType(e.target.value as VehicleType)}><option>Car</option><option>Bike</option><option>SUV</option></select></label><label className="field-label">Duration<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{Array.from({length:12},(_,i)=><option value={i+1} key={i}>{i+1} hour(s)</option>)}</select></label></div>
        {bookingError&&<div className="form-error"><AlertTriangle size={15}/>{bookingError}</div>}
        {data.water>=data.waterThreshold&&<div className="form-error"><AlertTriangle size={15}/>Bookings are paused due to the active flood threshold.</div>}
        <div className="booking-note"><ShieldCheck size={16}/> Only available, flood-safe spaces can be reserved.</div>
        <div className="modal-actions"><button type="button" className="button secondary" onClick={()=>setShowBooking(false)}>Cancel</button><button type="submit" className="button primary" disabled={counts.available===0||data.water>=data.waterThreshold}>Confirm reservation <Check size={15}/></button></div>
      </form></div></div>}
  </div>;
}

function Stat({title,value,icon,tone,detail}:{title:string;value:number;icon:React.ReactNode;tone:string;detail:string}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-copy"><span>{title}</span><strong>{value}</strong><small>{detail}</small></div><div className="stat-trend"><ArrowUpRight size={15}/></div></div>;
}
function MiniMap({slots,onSelect}:{slots:Slot[];onSelect:(id:number)=>void}) {
  return <div className="mini-map">{slots.map(s=><button title={`Slot ${s.id}: ${s.status}`} key={s.id} onClick={()=>onSelect(s.id)} className={`mini-slot ${s.status==="Available"?"available":s.status==="Occupied"?"occupied":s.status==="Reserved"?"reserved":"blocked"}`}>{fmt(s.id)}</button>)}</div>;
}
function Empty({text}:{text:string}) { return <div className="empty-state"><div><ParkingCircle size={22}/></div><p>{text}</p></div>; }
