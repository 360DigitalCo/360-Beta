
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const state = {
    data:null,
    metric:"temperature",
    airKey:"",
    alertsKey:"",
    airLoadedAt:0,
    alertsLoadedAt:0,
    airController:null,
    alertsController:null,
    radarLayer:null,
    radarTimer:null,
    radarMap:null
  };

  const safeText = (node,value) => { if(node) node.textContent = value == null ? "" : String(value); };
  const unit = () => localStorage.getItem("360_weather_unit") === "F" ? "F" : "C";
  const temp = value => unit() === "F" ? Math.round(value * 9 / 5 + 32) + "°" : Math.round(value) + "°";
  const number = (value,digits=0) => Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : "—";

  function currentHourIndex(data){
    const times = data?.hourly?.time || [];
    const current = data?.current?.time || "";
    let index = times.findIndex(value => value >= current);
    return index < 0 ? 0 : index;
  }

  function makeBrief(data){
    const hourly = data.hourly || {};
    const start = currentHourIndex(data);
    const end = Math.min(start + 12, (hourly.time || []).length);
    const rain = [];
    let maxWind = 0;
    let maxTemp = -Infinity;
    let minTemp = Infinity;

    for(let i=start;i<end;i++){
      const probability = Number(hourly.precipitation_probability?.[i] || 0);
      const wind = Number(hourly.wind_gusts_10m?.[i] ?? hourly.wind_speed_10m?.[i] ?? 0);
      const value = Number(hourly.temperature_2m?.[i]);
      if(probability >= 40) rain.push({time:hourly.time[i],probability});
      if(Number.isFinite(wind)) maxWind = Math.max(maxWind,wind);
      if(Number.isFinite(value)){
        maxTemp = Math.max(maxTemp,value);
        minTemp = Math.min(minTemp,value);
      }
    }

    const current = Number(data.current?.temperature_2m);
    let headline = "Conditions look fairly steady over the next several hours.";
    if(rain.length){
      const at = rain[0].time.slice(11,16);
      headline = "Rain is possible around " + at + ", with the highest near-term chance at " + Math.max(...rain.map(item => item.probability)) + "%.";
    }else if(maxWind >= 45){
      headline = "Gusty conditions are expected, with forecast gusts reaching about " + Math.round(maxWind) + " km/h.";
    }else if(Number.isFinite(current) && Number.isFinite(maxTemp) && Number.isFinite(minTemp) && maxTemp - minTemp >= 7){
      headline = "Temperatures may swing by about " + Math.round((maxTemp-minTemp) * (unit()==="F" ? 9/5 : 1)) + "°" + unit() + " through the next 12 hours.";
    }else if(data.current?.weather_code >= 95){
      headline = "Thunderstorms are currently being reported in the forecast. Check the alert panel before heading out.";
    }else if(data.current?.weather_code >= 61 && data.current?.weather_code <= 82){
      headline = "Wet weather is in the current forecast. Keep rain gear nearby.";
    }

    safeText($("wx4BriefText"),headline);
    const tags = [];
    if(Number.isFinite(current)) tags.push("Now " + temp(current));
    if(Number.isFinite(maxWind)) tags.push("Peak gust " + Math.round(maxWind) + " km/h");
    if(rain.length) tags.push("Rain chance " + Math.max(...rain.map(item => item.probability)) + "%");
    if(Number.isFinite(data.daily?.uv_index_max?.[0])) tags.push("UV " + number(data.daily.uv_index_max[0],1));
    const box = $("wx4BriefTags");
    if(box){
      box.replaceChildren();
      tags.forEach(label => {
        const span = document.createElement("span");
        span.className = "wx4-tag";
        span.textContent = label;
        box.appendChild(span);
      });
    }
  }

  function aqiBand(value){
    if(value <= 50) return ["Good","Air quality is considered satisfactory.", "good"];
    if(value <= 100) return ["Moderate","Unusually sensitive people may want to reduce prolonged outdoor exertion.", "moderate"];
    if(value <= 150) return ["Unhealthy for sensitive groups","Sensitive groups may experience effects. Consider shorter outdoor activity.", "sensitive"];
    if(value <= 200) return ["Unhealthy","Consider reducing prolonged outdoor exertion.", "unhealthy"];
    if(value <= 300) return ["Very unhealthy","Health alert: reduce outdoor exertion.", "very-unhealthy"];
    return ["Hazardous","Health warning: avoid prolonged outdoor exertion.", "hazardous"];
  }

  async function loadAir(data){
    const key = data._lat.toFixed(3) + "," + data._lon.toFixed(3);
    if(state.airKey === key && Date.now()-state.airLoadedAt < 10*60*1000) return;
    state.airKey = key;
    state.airLoadedAt = Date.now();
    if(state.airController) state.airController.abort();
    state.airController = new AbortController();
    safeText($("wx4AqiLabel"),"Loading air quality…");
    try{
      const url = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + data._lat +
        "&longitude=" + data._lon +
        "&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&timezone=auto";
      const response = await fetch(url,{signal:state.airController.signal});
      if(!response.ok) throw new Error("Air quality service returned " + response.status);
      const result = await response.json();
      const current = result.current || {};
      const aqi = Number(current.us_aqi);
      if(!Number.isFinite(aqi)) throw new Error("AQI not available for this location");
      const band = aqiBand(aqi);
      const value = $("wx4AqiValue");
      value.className = "wx4-aqi-value " + band[2];
      safeText(value,Math.round(aqi));
      safeText($("wx4AqiLabel"),band[0]);
      safeText($("wx4AqiCopy"),band[1]);

      const pollutants = [
        ["PM2.5",current.pm2_5,"µg/m³"],
        ["PM10",current.pm10,"µg/m³"],
        ["Ozone",current.ozone,"µg/m³"],
        ["Nitrogen dioxide",current.nitrogen_dioxide,"µg/m³"]
      ];
      const list = $("wx4Pollutants");
      list.replaceChildren();
      pollutants.forEach(([label,value,unitLabel]) => {
        const item = document.createElement("div");
        item.className = "wx4-pollutant";
        const name = document.createElement("span");
        name.textContent = label;
        const reading = document.createElement("strong");
        reading.textContent = Number.isFinite(Number(value)) ? number(value,1) + " " + unitLabel : "—";
        item.append(name,reading);
        list.appendChild(item);
      });
    }catch(error){
      if(error.name === "AbortError") return;
      safeText($("wx4AqiLabel"),"Air quality unavailable");
      safeText($("wx4AqiCopy"),"The air-quality feed could not be loaded for this location.");
      safeText($("wx4AqiValue"),"—");
      $("wx4AqiValue").className = "wx4-aqi-value";
      $("wx4Pollutants").replaceChildren();
    }
  }

  function nwsCovers(lat,lon){
    const lower48 = lat >= 24 && lat <= 50 && lon >= -126 && lon <= -66;
    const alaska = lat >= 51 && lat <= 72 && lon >= -180 && lon <= -129;
    const hawaii = lat >= 18 && lat <= 23 && lon >= -161 && lon <= -154;
    return lower48 || alaska || hawaii;
  }

  async function loadAlerts(data){
    const key = data._lat.toFixed(3) + "," + data._lon.toFixed(3);
    const panel = $("wx4Alerts");
    if(!nwsCovers(data._lat,data._lon)){
      panel.style.display = "none";
      return;
    }
    panel.style.display = "";
    if(state.alertsKey === key && Date.now()-state.alertsLoadedAt < 5*60*1000) return;
    state.alertsKey = key;
    state.alertsLoadedAt = Date.now();
    if(state.alertsController) state.alertsController.abort();
    state.alertsController = new AbortController();
    safeText($("wx4AlertsBody"),"Checking official National Weather Service alerts…");
    try{
      const url = "https://api.weather.gov/alerts/active?point=" + data._lat.toFixed(4) + "," + data._lon.toFixed(4);
      const response = await fetch(url,{
        headers:{Accept:"application/geo+json"},
        signal:state.alertsController.signal
      });
      if(!response.ok) throw new Error("NWS returned " + response.status);
      const payload = await response.json();
      const features = Array.isArray(payload.features) ? payload.features : [];
      const body = $("wx4AlertsBody");
      body.replaceChildren();
      if(!features.length){
        const empty = document.createElement("p");
        empty.className = "wx4-empty";
        empty.textContent = "No active NWS watches, warnings, or advisories are listed for this point.";
        body.appendChild(empty);
        return;
      }
      features.slice(0,5).forEach(feature => {
        const props = feature.properties || {};
        const card = document.createElement("article");
        const severity = String(props.severity || "").toLowerCase();
        card.className = "wx4-alert" + (severity === "extreme" ? " extreme" : severity === "severe" ? " severe" : "");
        const title = document.createElement("strong");
        title.textContent = props.event || "Weather alert";
        const details = document.createElement("p");
        details.textContent = props.headline || props.description?.slice(0,220) || "See the official alert for details.";
        card.append(title,details);
        if(props.ends){
          const end = document.createElement("p");
          end.textContent = "Expires " + new Date(props.ends).toLocaleString();
          card.appendChild(end);
        }
        body.appendChild(card);
      });
    }catch(error){
      if(error.name === "AbortError") return;
      const body = $("wx4AlertsBody");
      body.replaceChildren();
      const empty = document.createElement("p");
      empty.className = "wx4-empty";
      empty.textContent = "Official alerts could not be retrieved right now. Check weather.gov for current notices.";
      body.appendChild(empty);
    }
  }

  function savedPlaces(){
    try{
      const value = JSON.parse(localStorage.getItem("360_weather_saved_places") || "[]");
      return Array.isArray(value) ? value.filter(item => item && item.name && Number.isFinite(item.lat) && Number.isFinite(item.lon)).slice(0,6) : [];
    }catch(_){ return []; }
  }

  function renderPlaces(){
    const list = $("wx4Places");
    if(!list) return;
    list.replaceChildren();
    const places = savedPlaces();
    if(!places.length){
      const empty = document.createElement("span");
      empty.className = "wx4-empty";
      empty.textContent = "Save a location to keep it here for quick access.";
      list.appendChild(empty);
      return;
    }
    places.forEach((place,index) => {
      const chip = document.createElement("button");
      chip.className = "wx4-place";
      chip.type = "button";
      chip.title = "Load " + place.name;
      const name = document.createElement("span");
      name.textContent = place.name;
      const remove = document.createElement("span");
      remove.className = "wx4-place-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label","Remove " + place.name);
      chip.append(name,remove);
      chip.addEventListener("click",event => {
        if(event.target === remove){
          event.stopPropagation();
          const next = savedPlaces().filter((_,i) => i !== index);
          localStorage.setItem("360_weather_saved_places",JSON.stringify(next));
          renderPlaces();
          return;
        }
        if(typeof window.loadCity === "function") window.loadCity(place.name);
      });
      list.appendChild(chip);
    });
  }

  function saveCurrentPlace(){
    const data = state.data;
    if(!data) return;
    const places = savedPlaces();
    const key = data._lat.toFixed(3) + "," + data._lon.toFixed(3);
    if(places.some(place => place.lat.toFixed(3) + "," + place.lon.toFixed(3) === key)) return;
    if(places.length >= 6) places.shift();
    places.push({name:data._cityName,lat:data._lat,lon:data._lon});
    localStorage.setItem("360_weather_saved_places",JSON.stringify(places));
    renderPlaces();
    safeText($("wx4SavePlace"),"Saved");
    setTimeout(() => safeText($("wx4SavePlace"),"Save place"),1200);
  }

  function renderChart(){
    const canvas = $("wx4Chart");
    const data = state.data;
    if(!canvas || !data?.hourly) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280,rect.width);
    const height = 205;
    const dpr = Math.min(window.devicePixelRatio || 1,2);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);

    const hourly = data.hourly;
    const start = currentHourIndex(data);
    const count = Math.min(24,hourly.time.length-start);
    if(count < 2) return;

    let values = [];
    let label = "";
    let suffix = "";
    if(state.metric === "rain"){
      values = hourly.precipitation_probability.slice(start,start+count).map(value => Number(value || 0));
      label = "Rain chance";
      suffix = "%";
    }else if(state.metric === "wind"){
      values = (hourly.wind_speed_10m || hourly.wind_gusts_10m).slice(start,start+count).map(value => Number(value || 0));
      label = "Wind speed";
      suffix = " km/h";
    }else{
      values = hourly.temperature_2m.slice(start,start+count).map(value => unit() === "F" ? value*9/5+32 : Number(value));
      label = "Temperature";
      suffix = "°";
    }

    const left=36,right=12,top=16,bottom=30;
    const plotW=width-left-right,plotH=height-top-bottom;
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const pad = Math.max((maxVal-minVal)*.18,state.metric==="rain"?8:2);
    const low = state.metric==="temperature" ? minVal-pad : Math.max(0,minVal-pad);
    const high = maxVal+pad || 1;
    const x = i => left+(i/(count-1))*plotW;
    const y = value => top+((high-value)/(high-low))*plotH;

    ctx.font = "10px system-ui";
    ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--br").trim() || "rgba(127,127,127,.2)";
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--mut").trim() || "#888";
    ctx.lineWidth = 1;
    for(let i=0;i<4;i++){
      const gy=top+(i/3)*plotH;
      ctx.beginPath();ctx.moveTo(left,gy);ctx.lineTo(width-right,gy);ctx.stroke();
      const value=high-(i/3)*(high-low);
      ctx.fillText(Math.round(value)+suffix,2,gy+3);
    }

    if(state.metric==="rain"){
      const barW=Math.max(3,plotW/count*.55);
      ctx.fillStyle="rgba(59,130,246,.5)";
      values.forEach((value,i)=>{
        const barH=(value/(high-low))*plotH;
        ctx.fillRect(x(i)-barW/2,top+plotH-barH,barW,barH);
      });
    }else{
      const color = getComputedStyle(document.body).getPropertyValue("--a").trim() || "#3b82f6";
      ctx.beginPath();
      values.forEach((value,i)=>i===0?ctx.moveTo(x(i),y(value)):ctx.lineTo(x(i),y(value)));
      ctx.lineTo(x(count-1),top+plotH);
      ctx.lineTo(x(0),top+plotH);
      ctx.closePath();
      ctx.fillStyle="rgba(59,130,246,.10)";
      ctx.fill();
      ctx.beginPath();
      values.forEach((value,i)=>i===0?ctx.moveTo(x(i),y(value)):ctx.lineTo(x(i),y(value)));
      ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.lineJoin="round";ctx.lineCap="round";ctx.stroke();
      values.forEach((value,i)=>{
        if(i%4===0 || i===count-1){
          ctx.beginPath();ctx.arc(x(i),y(value),3,0,Math.PI*2);
          ctx.fillStyle=color;ctx.fill();
        }
      });
    }

    for(let i=0;i<count;i+=Math.max(1,Math.floor(count/6))){
      const time = hourly.time[start+i] || "";
      const labelTime = time.slice(11,16);
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--mut").trim() || "#888";
      ctx.fillText(labelTime,x(i)-14,height-9);
    }
    const max = Math.max(...values);
    const min = Math.min(...values);
    safeText($("wx4ChartSummary"),label + ": " + (state.metric==="temperature" ? Math.round(minVal) + "° to " + Math.round(maxVal) + "°" : Math.round(min) + suffix + " to " + Math.round(max) + suffix) + " over the next " + count + " hours.");
  }

  function setupRadar(map,data){
    const panel = $("wx4Radar");
    if(!panel || !map || !window.L) return;
    const lat=data._lat,lon=data._lon;
    const inRadarArea = nwsCovers(lat,lon) || (lat >= 10 && lat <= 25 && lon >= -85 && lon <= -55) || (lat >= 12 && lat <= 15 && lon >= 144 && lon <= 146);
    panel.style.display = inRadarArea ? "flex" : "none";
    if(!inRadarArea) return;

    if(state.radarMap !== map){
      if(state.radarLayer && state.radarMap) state.radarMap.removeLayer(state.radarLayer);
      state.radarMap=map;
      state.radarLayer=L.tileLayer.wms(
        "https://mapservices.weather.noaa.gov/eventdriven/services/radar/radar_base_reflectivity_time/ImageServer/WMSServer",
        {layers:"0",format:"image/png",transparent:true,version:"1.3.0",opacity:.68,attribution:"Radar: NOAA / National Weather Service"}
      );
      state.radarLayer.addTo(map);
      state.radarLayer.setOpacity(0);
    }
    const slider=$("wx4RadarSlider");
    const timeLabel=$("wx4RadarTime");
    const toggle=$("wx4RadarToggle");
    const latest=Math.floor(Date.now()/600000)*600000-600000;
    const value=Number(slider.value || 24);
    const at=latest-(24-value)*600000;
    state.radarLayer.setParams({time:new Date(at).toISOString()});
    safeText(timeLabel,value===24?"Latest available":new Date(at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit",timeZone:"UTC"})+" UTC");
    toggle.classList.toggle("active",state.radarLayer.options.opacity>0);
    safeText(toggle,state.radarLayer.options.opacity>0?"Radar on":"Radar off");
  }

  function radarTimeChanged(){
    if(!state.radarLayer) return;
    const latest=Math.floor(Date.now()/600000)*600000-600000;
    const value=Number($("wx4RadarSlider").value);
    const at=latest-(24-value)*600000;
    state.radarLayer.setParams({time:new Date(at).toISOString()});
    safeText($("wx4RadarTime"),value===24?"Latest available":new Date(at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit",timeZone:"UTC"})+" UTC");
  }

  function toggleRadar(){
    const layer=state.radarLayer;
    if(!layer) return;
    const enabled=layer.options.opacity>0;
    layer.setOpacity(enabled?0:.68);
    $("wx4RadarToggle").classList.toggle("active",!enabled);
    safeText($("wx4RadarToggle"),enabled?"Radar off":"Radar on");
    if(!enabled) radarTimeChanged();
  }

  function playRadar(){
    if(state.radarTimer){
      clearInterval(state.radarTimer);
      state.radarTimer=null;
      safeText($("wx4RadarPlay"),"Play");
      return;
    }
    if(!state.radarLayer) return;
    if(state.radarLayer.options.opacity===0) toggleRadar();
    const slider=$("wx4RadarSlider");
    if(Number(slider.value)>=24) slider.value="0";
    safeText($("wx4RadarPlay"),"Pause");
    state.radarTimer=setInterval(()=>{
      const next=Number(slider.value)+1;
      slider.value=String(next);
      radarTimeChanged();
      if(next>=24){
        clearInterval(state.radarTimer);
        state.radarTimer=null;
        safeText($("wx4RadarPlay"),"Play");
      }
    },650);
  }

  function update(data){
    if(!data || !data.current || !data.hourly) return;
    state.data=data;
    safeText($("wx4Updated"),"Updated " + new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}));
    makeBrief(data);
    renderChart();
    loadAir(data);
    loadAlerts(data);
    renderPlaces();
    if(window.weatherMap) setupRadar(window.weatherMap,data);
  }

  const originalRender = window.renderAll;
  if(typeof originalRender === "function"){
    window.renderAll = function(data){
      const result=originalRender(data);
      update(data);
      return result;
    };
  }

  document.addEventListener("360-weather-map-ready",event=>{
    if(state.data) setupRadar(event.detail?.map,state.data);
  });

  $("wx4Refresh")?.addEventListener("click",()=>{
    if(state.data && typeof window.loadCity === "function") window.loadCity(state.data._cityName);
  });
  $("wx4SavePlace")?.addEventListener("click",saveCurrentPlace);
  $("wx4RadarToggle")?.addEventListener("click",toggleRadar);
  $("wx4RadarPlay")?.addEventListener("click",playRadar);
  $("wx4RadarSlider")?.addEventListener("input",radarTimeChanged);
  document.querySelectorAll("[data-wx4-metric]").forEach(button=>{
    button.addEventListener("click",()=>{
      state.metric=button.dataset.wx4Metric;
      document.querySelectorAll("[data-wx4-metric]").forEach(item=>item.classList.toggle("active",item===button));
      renderChart();
    });
  });
  window.addEventListener("resize",()=>{ if(state.data) renderChart(); });
  renderPlaces();
})();
