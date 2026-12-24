(function () {
  "use strict";
  let workspace;
  const escape = SL.escapeHTML;

  function render() {
    const gaps = workspace.gaps || [];
    const readiness = Number(workspace.readiness_percentage ?? SL.localReadiness(gaps) ?? 0);
    const met = gaps.filter((item) => item.status === "Met").length;
    const needs = gaps.filter((item) => item.gap > 0).length;
    document.getElementById("skill-role").textContent = workspace.learner.target_role_name || "Choose a target role";
    document.getElementById("skill-summary").textContent = `${gaps.length} role skills compared · ${met} at target level · ${needs} opportunities to grow`;
    document.getElementById("skill-readiness").textContent = `${readiness}%`;
    document.getElementById("skill-readiness-ring").style.setProperty("--readiness", `${readiness}%`);
    document.getElementById("skill-met-count").textContent = met;
    document.getElementById("skill-gap-count").textContent = needs;
    const list = document.getElementById("skill-comparison");
    list.innerHTML = gaps.length ? gaps.map((item) => {
      const gap = Number(item.gap);
      const current = Number(item.current_level);
      const required = Number(item.required_level);
      const status = item.status === "Met" ? ["status-met", "At target"] : current ? ["status-learning", "In progress"] : ["status-missing", "To learn"];
      return `<div class="col-md-6"><article class="focus-card h-100"><div class="d-flex justify-content-between align-items-start gap-2"><div><div class="fw-bold">${escape(item.skill_name)}</div><div class="small muted mt-1">Required level ${required} · Your level ${current || "Not rated"}</div></div><span class="skill-status ${status[0]}">${status[1]}</span></div><div class="comparison-track my-3"><span class="${gap ? "gap" : ""}" style="width:${Math.min(100, Math.round(current / required * 100))}%"></span></div><div class="d-flex justify-content-between small muted"><span>${gap ? `${gap} level${gap === 1 ? "" : "s"} to target` : "Requirement met"}</span>${gap ? `<a href="courses.html" class="fw-bold text-primary">Find a course <i class="bi bi-arrow-right"></i></a>` : '<span class="text-success fw-bold"><i class="bi bi-check-circle me-1"></i>Strong match</span>'}</div></article></div>`;
    }).join("") : '<div class="col-12"><div class="empty-state"><i class="bi bi-compass fs-3 d-block mb-2"></i>Choose a target role on your profile to see a personalized skill comparison.</div></div>';
    if (window.Chart) {
      const canvas = document.getElementById("skill-chart");
      Chart.getChart(canvas)?.destroy();
      new Chart(canvas, {
        type: "bar",
        data: {
          labels: gaps.map((item) => item.skill_name),
          datasets: [
            { label: "Your level", data: gaps.map((item) => Number(item.current_level)), backgroundColor: "#3b82f6", borderRadius: 5, maxBarThickness: 18 },
            { label: "Role target", data: gaps.map((item) => Number(item.required_level)), backgroundColor: gaps.map((item) => Number(item.gap) ? "#fed7aa" : "#bbf7d0"), borderRadius: 5, maxBarThickness: 18 }
          ]
        },
        options: { indexAxis: "y", maintainAspectRatio: false, responsive: true, plugins: { legend: { position: "bottom" } }, scales: { x: { min: 0, max: 5, ticks: { stepSize: 1 }, grid: { color: "#edf1f7" } }, y: { grid: { display: false } } } }
      });
    }
  }

  document.getElementById("analyze-gaps").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      workspace = await SL.loadWorkspace();
      render();
      SL.notify("Your skill analysis is up to date.", "success");
    } catch (error) {
      SL.notify(error.message, "danger");
    } finally {
      button.disabled = false;
    }
  });
  document.addEventListener("DOMContentLoaded", async () => {
    try { workspace = await SL.loadWorkspace(); render(); }
    catch (error) { SL.notify(error.message, "danger"); }
  });
}());
