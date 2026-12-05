
(() => {
  "use strict";

  const config = window.SMM_CONFIG;

  const $ = (id) => document.getElementById(id);

  const message = (id, text) => {
    const el = $(id);
    if (el) el.textContent = text || "";
  };

  if (!config?.SUPABASE_URL || !config?.SUPABASE_PUBLISHABLE_KEY ||
      config.SUPABASE_PUBLISHABLE_KEY.includes("PASTE_")) {
    message("message", "Please configure your Supabase URL and Publishable Key in assets/config.js.");
    return;
  }

  if (!window.supabase?.createClient) {
    message("message", "Supabase library failed to load. Please refresh the page.");
    return;
  }

  const db = window.supabase.createClient(
    config.SUPABASE_URL,
    config.SUPABASE_PUBLISHABLE_KEY
  );

    let currentUser = null;
  let currentProfile = null;

  async function fetchProviderServices() {
    const { data, error } = await db.functions.invoke("proboostph-api", {
      body: {}
    });

    if (error) throw error;
    return data.services;
  }

  function activatePage(pageId) {

  function activatePage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const page = document.getElementById(pageId);
  if (page) page.classList.add("active");
}

function showAuth() {
  activatePage("auth");

  const adminMenu = $("adminMenu");
  if (adminMenu) adminMenu.hidden = true;
}

function showDashboard() {
  activatePage("dashboard");

  const adminMenu = $("adminMenu");
  if (adminMenu) {
    adminMenu.hidden = currentProfile?.role !== "admin";
  }
}

  async function loadProfile() {
    if (!currentUser) return;

    const { data, error } = await db
      .from("profiles")
      .select("id, username, role, status")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error("Profile not found. Please contact the administrator.");
    }

    if (data.status !== "active") {
      await db.auth.signOut();
      throw new Error("Your account is not active. Please contact the administrator.");
    }

    currentProfile = data;

    $("username").textContent = data.username || "User";
    $("roleText").textContent = data.role || "user";
    $("accountStatus").textContent = data.status || "active";

    showDashboard();

    await loadWallet();
await loadServices();

try {
  const services = await fetchProviderServices();
  console.log("PROBOOSTPH services:", services);
  message(
    "dashboardMessage",
    "PROVIDER CONNECTED! " + services.length + " services found."
  );
} catch (error) {
  console.error("Provider error:", error);
  message("dashboardMessage", "Provider test failed: " + error.message);
}

await loadOrders();

    if (data.role === "admin") {
      await loadAdminOverview();
    }
  }

  async function loadWallet() {
    const { data, error } = await db
      .from("wallets")
      .select("balance")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (error) {
      message("dashboardMessage", "Wallet: " + error.message);
      return;
    }

    const balance = Number(data?.balance || 0);
    $("balance").textContent = "₱" + balance.toFixed(2);
  }

  let allServices = [];

  async function loadServices() {
    const list = $("servicesList");
    if (!list) return;

    list.textContent = "Loading services...";

    const { data, error } = await db
      .from("services")
      .select("id, name, description, price, min_quantity, max_quantity, speed")
      .eq("active", true)
      .order("name");

    if (error) {
      list.textContent = "Unable to load services: " + error.message;
      return;
    }

    allServices = data || [];
    renderServices();
  }

  function renderServices() {
    const list = $("servicesList");
    const search = ($("serviceSearch")?.value || "").toLowerCase();

    list.replaceChildren();

    const filtered = allServices.filter(service =>
      (service.name || "").toLowerCase().includes(search)
    );

    if (!filtered.length) {
      list.textContent = "No active services found.";
      return;
    }

    filtered.forEach(service => {
      const card = document.createElement("div");
      card.className = "stat-card";

      const name = document.createElement("h3");
      name.textContent = service.name;

      const price = document.createElement("p");
      price.textContent = "Rate: ₱" + Number(service.price || 0).toFixed(2);

      const details = document.createElement("p");
      details.textContent =
        "Min: " + (service.min_quantity ?? "-") +
        " | Max: " + (service.max_quantity ?? "-");

      card.append(name, price, details);
      list.append(card);
    });
  }

  async function loadOrders() {
    const list = $("ordersList");
    if (!list) return;

    list.textContent = "Loading orders...";

    const { data, error } = await db
      .from("orders")
      .select("id, link, quantity, charge, status, created_at")
      .eq("user_id", currentUser.id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      list.textContent = "Unable to load orders: " + error.message;
      return;
    }

    list.replaceChildren();

    if (!data?.length) {
      list.textContent = "You have no orders yet.";
      return;
    }

    data.forEach(order => {
      const card = document.createElement("div");
      card.className = "stat-card";

      const heading = document.createElement("h3");
      heading.textContent = "Order #" + order.id;

      const status = document.createElement("p");
      status.textContent = "Status: " + order.status;

      const quantity = document.createElement("p");
      quantity.textContent = "Quantity: " + order.quantity;

      const charge = document.createElement("p");
      charge.textContent = "Charge: ₱" + Number(order.charge || 0).toFixed(2);

      card.append(heading, status, quantity, charge);
      list.append(card);
    });
  }

  async function loadAdminOverview() {
    const counts = [
      ["totalUsers", "profiles"],
      ["totalOrders", "orders"],
      ["totalServices", "services"],
      ["totalTickets", "tickets"]
    ];

    for (const [elementId, table] of counts) {
      const { count, error } = await db
        .from(table)
        .select("*", { count: "exact", head: true });

      if (!error) {
        $(elementId).textContent = count ?? 0;
      } else {
        $(elementId).textContent = "—";
        message("adminMessage", "Some admin statistics could not be loaded.");
      }
    }
  }

  async function register() {
    const username = $("regUsername").value.trim();
    const email = $("regEmail").value.trim();
    const password = $("regPassword").value;

    if (!username || !email || !password) {
      message("message", "Please complete all registration fields.");
      return;
    }

    if (password.length < 6) {
      message("message", "Password must be at least 6 characters.");
      return;
    }

    $("registerBtn").disabled = true;
    message("message", "Creating your account...");

    try {
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: { username }
        }
      });

      if (error) throw error;

      if (data.session) {
        currentUser = data.user;
        await loadProfile();
        message("dashboardMessage", "Account created successfully!");
      } else {
        message("message", "Registration successful! Check your email to confirm your account before logging in.");
      }
    } catch (error) {
      message("message", error.message);
    } finally {
      $("registerBtn").disabled = false;
    }
  }

  async function login() {
    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    if (!email || !password) {
      message("message", "Enter your email and password.");
      return;
    }

    $("loginBtn").disabled = true;
    message("message", "Logging in...");

    try {
      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      currentUser = data.user;
      await loadProfile();
      message("dashboardMessage", "Welcome back!");
    } catch (error) {
      showAuth();
      message("message", error.message);
    } finally {
      $("loginBtn").disabled = false;
    }
  }

  async function logout() {
    const { error } = await db.auth.signOut();

    if (error) {
      message("dashboardMessage", error.message);
      return;
    }

    currentUser = null;
    currentProfile = null;
    showAuth();
    message("message", "You have logged out.");
  }

  $("registerBtn")?.addEventListener("click", register);
  $("loginBtn")?.addEventListener("click", login);
  $("logoutBtn")?.addEventListener("click", logout);
  $("serviceSearch")?.addEventListener("input", renderServices);

  $("refreshAdminBtn")?.addEventListener("click", loadAdminOverview);

  async function start() {
    showAuth();
    message("message", "Checking session...");

    const { data, error } = await db.auth.getSession();

    if (error) {
      message("message", error.message);
      return;
    }

    if (data.session) {
      currentUser = data.session.user;

      try {
        await loadProfile();
      } catch (error) {
        showAuth();
        message("message", error.message);
      }
    } else {
      message("message", "");
    }

    db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        currentUser = null;
        currentProfile = null;
        showAuth();
      }
    });
  }

  start();
})();
        
