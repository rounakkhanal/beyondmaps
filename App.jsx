import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { Search, Layers3, Compass, Plus, Map as MapIcon, List, SlidersHorizontal, LocateFixed, ZoomIn, ZoomOut, X, ArrowUpRight, ShieldCheck, Clock3, MapPin, ChevronDown, Sparkles, Send, Menu, Info, Globe2, Leaf, Users, BookOpen, HeartHandshake, Building2 } from "lucide-react";
import { categories, records, mapGeoJSON } from "./data";

const icons = { places:Building2, culture:BookOpen, environment:Leaf, social:Users, wildlife:Leaf, solutions:HeartHandshake, research:Info };
const mapStyle = "https://tiles.openfreemap.org/styles/liberty";

function App(){
  const mapNode=useRef(null), mapRef=useRef(null), markersRef=useRef([]);
  const [activeLayers,setActiveLayers]=useState(["places","culture","environment","solutions","wildlife","research"]);
  const [selected,setSelected]=useState(records[0]);
  const [query,setQuery]=useState("");
  const [view,setView]=useState("map");
  const [panel,setPanel]=useState("layers");
  const [mobileOpen,setMobileOpen]=useState(false);
  const [showContribute,setShowContribute]=useState(false);
  const [contribution,setContribution]=useState({title:"",type:"environment",description:""});
  const [submitted,setSubmitted]=useState(false);
  const [assistantOpen,setAssistantOpen]=useState(false);
  const [question,setQuestion]=useState("");
  const [assistantAnswer,setAssistantAnswer]=useState("");

  const filtered=useMemo(()=>records.filter(r=>(activeLayers.includes(r.category)) && (`${r.name} ${r.area} ${r.type} ${r.summary}`.toLowerCase().includes(query.toLowerCase()))),[activeLayers,query]);

  useEffect(()=>{
    if(!mapNode.current || mapRef.current) return;
    const map=new maplibregl.Map({container:mapNode.current,style:mapStyle,center:[85.34,27.70],zoom:11.2,attributionControl:true});
    map.addControl(new maplibregl.NavigationControl({showCompass:true}),"top-right");
    map.addControl(new maplibregl.ScaleControl({unit:"metric"}),"bottom-left");
    map.on("load",()=>{
      map.addSource("worldwise-records",{type:"geojson",data:mapGeoJSON});
      map.addLayer({id:"ww-points",type:"circle",source:"worldwise-records",paint:{
        "circle-radius":["interpolate",["linear"],["zoom"],8,6,14,10,18,14],
        "circle-color":["match",["get","category"],"culture","#c49a55","environment","#4b9b72","solutions","#54a6a0","wildlife","#7d91c7","research","#a18bc4","social","#d17a66","#6f9b8b"],
        "circle-stroke-width":2,"circle-stroke-color":"#fff","circle-opacity":0.94
      }});
      map.on("click","ww-points",e=>{const id=e.features?.[0]?.properties?.id;const item=records.find(r=>r.id===id);if(item){setSelected(item);setPanel("details");}});
      map.on("mouseenter","ww-points",()=>map.getCanvas().style.cursor="pointer");
      map.on("mouseleave","ww-points",()=>map.getCanvas().style.cursor="");
    });
    mapRef.current=map;
    return ()=>{map.remove();mapRef.current=null;};
  },[]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;
    const apply=()=>{if(map.getLayer("ww-points")) map.setFilter("ww-points",["in",["get","category"],["literal",activeLayers]]);};
    if(map.isStyleLoaded())apply();else map.once("load",apply);
  },[activeLayers]);

  useEffect(()=>{
    const map=mapRef.current;if(!map)return;
    markersRef.current.forEach(m=>m.remove());markersRef.current=[];
    if(view!=="map")return;
    filtered.forEach(item=>{
      const el=document.createElement("button");el.className="map-marker";el.type="button";
      const cat=categories.find(c=>c.id===item.category);el.style.setProperty("--marker",cat?.color||"#6f9b8b");el.setAttribute("aria-label",item.name);
      el.innerHTML='<span></span>';
      el.addEventListener("click",()=>{setSelected(item);setPanel("details");});
      // DOM markers provide accessible, clickable pins over the data-driven map layer.
      const marker=new maplibregl.Marker({element:el,anchor:"center"}).setLngLat(item.coords).addTo(map);markersRef.current.push(marker);
    });
  },[filtered,view]);

  const toggleLayer=id=>setActiveLayers(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const goTo=item=>{setSelected(item);setPanel("details");setView("map");mapRef.current?.flyTo({center:item.coords,zoom:14,duration:1000});setMobileOpen(false);};
  const submitContribution=e=>{e.preventDefault();setSubmitted(true);};
  const askAssistant=e=>{e.preventDefault();const q=question.trim();if(!q)return;setAssistantAnswer(`I can help explore “${q}”, but this prototype only has a small set of clearly labelled demonstration records. Try enabling the relevant map layers and selecting a marker. For a reliable answer, the production assistant must query verified platform records and cite its sources; it must not infer local conditions from incomplete data.`);};

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={()=>{setView("map");mapRef.current?.flyTo({center:[85.34,27.70],zoom:11.2});}}><span className="brand-mark"><Globe2 size={20}/></span><span>worldwise<span className="brand-dot">.</span><small>MAP WHAT MATTERS</small></span></button>
      <div className="top-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search places, topics, issues, organisations..." /><kbd>⌘ K</kbd></div>
      <div className="top-actions"><button className="text-button" onClick={()=>setAssistantOpen(true)}><Sparkles size={16}/> Ask the map</button><button className="add-button" onClick={()=>{setShowContribute(true);setSubmitted(false);}}><Plus size={17}/> Contribute</button><button className="avatar" aria-label="Profile">S</button></div>
      <button className="mobile-menu" onClick={()=>setMobileOpen(!mobileOpen)}><Menu/></button>
    </header>

    <main className="workspace">
      <aside className={`left-panel ${mobileOpen?"mobile-visible":""}`}>
        <div className="sidebar-head"><div><span className="eyebrow">EXPLORE THE WORLD</span><h1>Discover what<br/>matters nearby.</h1></div><button className="icon-button close-mobile" onClick={()=>setMobileOpen(false)}><X size={18}/></button></div>
        <div className="location-pill"><span className="live-dot"/><span>Kathmandu Valley, Nepal</span><ChevronDown size={14}/></div>
        <div className="sidebar-tabs"><button className={panel==="layers"?"active":""} onClick={()=>setPanel("layers")}><Layers3 size={16}/> Layers</button><button className={panel==="details"?"active":""} onClick={()=>setPanel("details")}><Compass size={16}/> Explore</button></div>
        {panel==="layers"? <div className="layer-content">
          <div className="section-row"><span className="section-title">MAP LAYERS</span><button className="subtle-button" onClick={()=>setActiveLayers(categories.map(c=>c.id))}>Select all</button></div>
          <p className="muted-copy">Combine layers to see how places, challenges and solutions connect.</p>
          <div className="layer-list">{categories.map(c=>{const Icon=icons[c.id]||MapPin;return <button key={c.id} className={`layer-item ${activeLayers.includes(c.id)?"checked":""}`} onClick={()=>toggleLayer(c.id)}><span className="layer-icon" style={{"--layer":c.color}}><Icon size={17}/></span><span className="layer-label">{c.label}<small>{records.filter(r=>r.category===c.id).length} mapped</small></span><span className={`switch ${activeLayers.includes(c.id)?"on":""}`}><i/></span></button>})}</div>
          <div className="sidebar-note"><ShieldCheck size={17}/><div><b>Evidence matters</b><p>Each contribution shows its review status and source. Demo records are not verified facts.</p></div></div>
        </div>:<div className="layer-content">
          <div className="section-row"><span className="section-title">DISCOVERED IN THIS VIEW</span><span className="count-pill">{filtered.length}</span></div>
          <div className="result-list">{filtered.map(r=><button key={r.id} className={`result-card ${selected?.id===r.id?"selected":""}`} onClick={()=>goTo(r)}><span className="result-dot" style={{"--marker":categories.find(c=>c.id===r.category)?.color}}/><span><b>{r.name}</b><small>{r.type} · {r.area}</small><em>{r.status}</em></span><ArrowUpRight size={15}/></button>)}</div>
        </div>}
        <div className="sidebar-footer"><span>WORLDWISE PREVIEW</span><span>Data is illustrative</span></div>
      </aside>

      <section className="map-area">
        <div className="map-topline"><div className="map-context"><span className="context-icon"><MapPin size={15}/></span><span><b>Kathmandu Valley</b><small>Explore the first regional dataset</small></span></div><div className="map-actions"><button className={`view-toggle ${view==="map"?"selected":""}`} onClick={()=>setView("map")}><MapIcon size={15}/> Map</button><button className={`view-toggle ${view==="list"?"selected":""}`} onClick={()=>setView("list")}><List size={15}/> List</button><button className="icon-button" title="Map options"><SlidersHorizontal size={17}/></button></div></div>
        <div className={`map-canvas ${view==="list"?"list-mode":""}`} ref={mapNode}>
          {view==="list"&&<div className="map-list-view">{filtered.map(r=><button key={r.id} className="list-row" onClick={()=>goTo(r)}><span className="result-dot" style={{"--marker":categories.find(c=>c.id===r.category)?.color}}/><span><b>{r.name}</b><small>{r.type} · {r.area}</small><em>{r.summary}</em></span><ArrowUpRight size={16}/></button>)}</div>}
          <div className="map-legend"><span className="legend-label">VISIBLE LAYERS</span>{categories.filter(c=>activeLayers.includes(c.id)).slice(0,4).map(c=><span key={c.id}><i style={{background:c.color}}/>{c.label}</span>)}{activeLayers.length>4&&<span>+{activeLayers.length-4} more</span>}</div>
          <div className="map-credit">Map data © OpenStreetMap contributors · OpenFreeMap</div>
        </div>
        <div className="map-bottom-card"><div className="bottom-card-icon"><Sparkles size={18}/></div><div><b>A richer view of the real world</b><p>Turn on layers to connect local knowledge, challenges and initiatives.</p></div><button onClick={()=>setAssistantOpen(true)}>Ask AI <ArrowUpRight size={14}/></button></div>
      </section>

      <aside className="right-panel">
        {selected?<><div className="detail-top"><span className="eyebrow">LOCATION PROFILE</span><button className="icon-button" onClick={()=>setSelected(null)}><X size={17}/></button></div>
          <div className="detail-visual"><div className="visual-grid"/><div className="visual-pin"><MapPin size={25}/></div><span className="visual-caption">KATHMANDU VALLEY · NEPAL</span></div>
          <div className="detail-body"><div className="detail-category"><span style={{background:categories.find(c=>c.id===selected.category)?.color}}/>{categories.find(c=>c.id===selected.category)?.label}</div><h2>{selected.name}</h2><div className="detail-location"><MapPin size={14}/>{selected.area}</div><p className="detail-summary">{selected.summary}</p>
            <div className="status-row"><span className="status-dot"/>{selected.status}<span className="status-sep">·</span><Clock3 size={13}/>{selected.updated}</div>
            <div className="detail-divider"/><h3>About this place</h3><p className="detail-text">{selected.detail}</p>
            <div className="source-box"><ShieldCheck size={17}/><div><b>Source & verification</b><p>{selected.source}</p><small>Not independently verified</small></div></div>
            <div className="detail-actions"><button className="primary-outline" onClick={()=>{setContribution({title:selected.name,type:selected.category,description:""});setShowContribute(true);setSubmitted(false);}}>Suggest an update</button><button className="icon-button" title="Focus on map" onClick={()=>mapRef.current?.flyTo({center:selected.coords,zoom:15})}><LocateFixed size={17}/></button></div>
            <div className="coordinates">COORDINATES <span>{selected.coords[1].toFixed(5)}° N, {selected.coords[0].toFixed(5)}° E</span></div>
          </div>
        </>:<div className="empty-detail"><span className="empty-icon"><Compass size={24}/></span><h3>Explore a place</h3><p>Select any map marker to discover its story, evidence and related information.</p></div>}
      </aside>
    </main>

    {showContribute&&<div className="modal-backdrop" onClick={()=>setShowContribute(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">COMMUNITY KNOWLEDGE</span><h2>Contribute to the map</h2></div><button className="icon-button" onClick={()=>setShowContribute(false)}><X/></button></div>{submitted?<div className="success-state"><span><ShieldCheck size={27}/></span><h3>Contribution prepared</h3><p>This preview does not send data to a server. In the full platform, your submission would enter a moderation queue before appearing on the public map.</p><button className="add-button" onClick={()=>setShowContribute(false)}>Done</button></div>:<form onSubmit={submitContribution}><label>What would you like to add?<input required value={contribution.title} onChange={e=>setContribution({...contribution,title:e.target.value})} placeholder="Name of place, issue or initiative"/></label><label>Information category<select value={contribution.type} onChange={e=>setContribution({...contribution,type:e.target.value})}>{categories.map(c=><option value={c.id} key={c.id}>{c.label}</option>)}</select></label><label>What should people know?<textarea required rows="4" value={contribution.description} onChange={e=>setContribution({...contribution,description:e.target.value})} placeholder="Describe what you observed. Include dates and sources where possible."/></label><div className="privacy-hint"><ShieldCheck size={16}/> Avoid sharing private personal details or sensitive species locations.</div><button className="add-button submit-wide" type="submit">Submit for review <ArrowUpRight size={16}/></button></form>}</div></div>}

    {assistantOpen&&<div className="assistant-panel"><div className="assistant-head"><div className="assistant-title"><span><Sparkles size={17}/></span><div><b>Ask the map</b><small>Geographic discovery assistant</small></div></div><button className="icon-button" onClick={()=>setAssistantOpen(false)}><X/></button></div><div className="assistant-content"><div className="assistant-intro"><span className="assistant-orb"><Sparkles size={23}/></span><h3>What would you like to discover?</h3><p>Ask about places, local needs, environmental information or community initiatives.</p></div><div className="prompt-chips">{["What initiatives are mapped nearby?","Show environmental research","Find cultural knowledge locations"].map(p=><button key={p} onClick={()=>setQuestion(p)}>{p}<ArrowUpRight size={13}/></button>)}</div>{assistantAnswer&&<div className="assistant-answer"><b>Map assistant · Preview</b><p>{assistantAnswer}</p></div>}</div><form className="assistant-input" onSubmit={askAssistant}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a geographic question..."/><button type="submit" aria-label="Send question"><Send size={17}/></button></form><div className="assistant-disclaimer">Preview assistant · Answers are not connected to live verified datasets.</div></div>}
    <nav className="mobile-nav"><button className="active" onClick={()=>setView("map")}><MapIcon size={18}/>Map</button><button onClick={()=>{setPanel("layers");setMobileOpen(true);}}><Layers3 size={18}/>Layers</button><button onClick={()=>setAssistantOpen(true)}><Sparkles size={18}/>Ask</button><button onClick={()=>setShowContribute(true)}><Plus size={18}/>Add</button></nav>
  </div>
}

export default App;