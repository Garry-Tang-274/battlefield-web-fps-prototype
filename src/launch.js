// Paint the preview while the larger scene modules load. The same
// briefing then seeds the deployment controls, even without this preview.
import { initialBriefing } from "./sorties.js?rev=20261229-r2";

const brief = initialBriefing();
const image = document.getElementById("launchScene");
image.onerror = () => image.remove();
image.src = brief.image.href;
document.getElementById("launchTitle").textContent = brief.title;
document.getElementById("launchEnglish").textContent = brief.en;
if (brief.hint) {
  const [topic, tip, detail] = brief.hint;
  document.getElementById("launchTopic").textContent = topic;
  document.getElementById("launchTip").textContent = tip;
  document.getElementById("launchDetail").textContent = detail;
}
