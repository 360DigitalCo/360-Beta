(() => {
  const KEY = "360mail_layout";
  const $ = id => document.getElementById(id);
  const app = $("mailApp");
  const modal = $("composeModal");
  if(!app || !modal){
    return;
  }

  function savedLayout(){
    try{
      return localStorage.getItem(KEY) === "gmail" ? "gmail" : "standard";
    }catch{
      return "standard";
    }
  }

  function setLayout(value){
    const layout = value === "gmail" ? "gmail" : "standard";
    app.dataset.layout = layout;
    document.querySelectorAll("[data-mail-layout]").forEach(control => {
      control.value = layout;
    });
    try{
      localStorage.setItem(KEY, layout);
    }catch{}
  }

  function setComposeState(state){
    modal.classList.toggle("minimized", state === "minimized");
    modal.classList.toggle("expanded", state === "expanded");
    const minimized = state === "minimized";
    $("composeMinimize").setAttribute("aria-label", minimized ? "Restore" : "Minimize");
    $("composeExpand").setAttribute("aria-label", state === "expanded" ? "Shrink" : "Expand");
    modal.setAttribute("aria-modal", String(state === "expanded" || window.innerWidth <= 720));
  }

  document.querySelectorAll("[data-mail-layout]").forEach(control => {
    control.addEventListener("change", () => setLayout(control.value));
  });
  $("composeMinimize").addEventListener("click", () => {
    setComposeState(modal.classList.contains("minimized") ? "docked" : "minimized");
  });
  $("composeExpand").addEventListener("click", () => {
    setComposeState(modal.classList.contains("expanded") ? "docked" : "expanded");
  });
  $("composeTitle").addEventListener("click", () => {
    if(modal.classList.contains("minimized")){
      setComposeState("docked");
    }
  });
  $("composeOptionsToggle").addEventListener("click", event => {
    const shown = modal.classList.toggle("show-options");
    event.currentTarget.setAttribute("aria-expanded", String(shown));
  });
  new MutationObserver(records => {
    const wasOpen = records[0].oldValue.split(" ").includes("open");
    if(!wasOpen && modal.classList.contains("open")){
      modal.classList.remove("show-options");
      $("composeOptionsToggle").setAttribute("aria-expanded", "false");
      setComposeState("docked");
    }
  }).observe(modal, { attributes:true, attributeFilter:["class"], attributeOldValue:true });

  $("rdReplyBottom").addEventListener("click", () => $("rdReply").click());
  $("rdForwardBottom").addEventListener("click", () => $("rdForward").click());

  setLayout(savedLayout());
})();
