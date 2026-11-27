const API_URL = "http://localhost:8000/api/documents/clip";

const titleInput = document.getElementById("title");
const tagsInput = document.getElementById("tags");
const saveBtn = document.getElementById("saveBtn");
const statusEl = document.getElementById("status");

let currentTab = null;

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  currentTab = tabs[0];
  if (currentTab) {
    titleInput.value = currentTab.title || currentTab.url || "";
  }
});

saveBtn.addEventListener("click", async () => {
  if (!currentTab) return;
  saveBtn.disabled = true;
  statusEl.className = "";
  statusEl.textContent = "Extracting & indexing...";

  try {
    const [{ result: pageText }] = await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: () => document.body?.innerText?.slice(0, 30000) || "",
    });

    const tags = tagsInput.value
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: titleInput.value || currentTab.url,
        url: currentTab.url,
        content: pageText || "",
        tags,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    statusEl.textContent = "Saved to SecondBrain!";
  } catch (err) {
    statusEl.className = "error";
    statusEl.textContent = `Failed: ${err.message}`;
  } finally {
    saveBtn.disabled = false;
  }
});
