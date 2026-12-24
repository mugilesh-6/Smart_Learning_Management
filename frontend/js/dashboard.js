(function () {
  "use strict";
  const escape = SL.escapeHTML;

  function courseItem(course) {
    const skills = course.addressed_skills || course.skills || [];
    return `<div class="course-list-item"><span class="icon-square icon-blue"><i class="bi ${escape(course.icon || "bi-play-circle")}"></i></span><div class="flex-grow-1 min-w-0"><a class="fw-bold text-truncate d-block" href="courses.html">${escape(course.course_name)}</a><div class="small muted">${escape(skills.join(" · ") || "Recommended for your learning path")}</div></div><a class="btn btn-soft btn-sm" href="courses.html">Explore</a></div>`;
  }

  function renderActivity(activity) {
    return activity.slice(0, 4).map((item) => `<div class="activity-item"><span class="activity-icon ${item.tone === "success" ? "icon-green" : item.tone === "warning" ? "icon-orange" : "icon-blue"}"><i class="bi ${escape(item.icon)}"></i></span><div class="flex-grow-1"><strong class="d-block small">${escape(item.title)}</strong><span class="small muted">${escape(item.detail)}</span></div><span class="small muted text-nowrap">${escape(item.time)}</span></div>`).join("");
  }

  function render(workspace) {
    const learner = workspace.learner;
    const gaps = workspace.gaps || [];
    const met = gaps.filter((item) => item.status === "Met").length;
    const missing = gaps.filter((item) => item.gap > 0).length;
    const enrolled = workspace.enrollments.filter((item) => item.status === "in_progress" || item.status === "enrolled").length;
    const completed = workspace.enrollments.filter((item) => item.status === "completed").length;
    const readiness = Number(workspace.readiness_percentage ?? SL.localReadiness(gaps) ?? 0);
    const profileCompletion = Math.round(([learner.name, learner.email, learner.target_role_id, workspace.skills.some((skill) => Number(skill.proficiency_level) > 0)].filter(Boolean).length / 4) * 100);
    document.getElementById("welcome-name").textContent = (learner.name || "Learner").split(" ")[0];
    document.getElementById("welcome-role").textContent = learner.target_role_name || "your career goal";
    document.getElementById("stat-skills").textContent = workspace.skills.filter((skill) => Number(skill.proficiency_level) > 0).length;
    document.getElementById("stat-gaps").textContent = missing;
    document.getElementById("stat-enrolled").textContent = enrolled;
    document.getElementById("stat-completed").textContent = completed;
    document.getElementById("readiness-number").textContent = `${readiness}%`;
    document.getElementById("readiness-ring").style.setProperty("--readiness", `${readiness}%`);
    document.getElementById("readiness-caption").textContent = missing ? `${missing} ${missing === 1 ? "skill needs" : "skills need"} your attention for ${learner.target_role_name}.` : "Your current skills meet the requirements for your role.";
    document.getElementById("skills-met").textContent = met;
    document.getElementById("skills-missing").textContent = missing;
    document.getElementById("profile-completion").textContent = `${profileCompletion}%`;
    document.getElementById("profile-progress").style.width = `${profileCompletion}%`;
    const courses = workspace.recommendations.slice(0, 3);
    document.getElementById("dashboard-recommendations").innerHTML = courses.length ? courses.map(courseItem).join("") : '<div class="empty-state"><i class="bi bi-stars fs-3 d-block mb-2"></i>You’re all caught up. Add a new career goal or skill to discover more learning.</div>';
    document.getElementById("recent-activity").innerHTML = workspace.activity.length ? renderActivity(workspace.activity) : '<div class="empty-state">Your learning activity will appear here.</div>';
    if (window.Chart) {
      const canvas = document.getElementById("learning-chart");
      const activeChart = Chart.getChart(canvas);
      if (activeChart) activeChart.destroy();
      new Chart(canvas, {
        type: "bar",
        data: {
          labels: workspace.enrollments.map((item) => item.course_name),
          datasets: [{
            label: "Course progress",
            data: workspace.enrollments.map((item) => Number(item.progress_percentage)),
            backgroundColor: workspace.enrollments.map((item) => item.status === "completed" ? "#22c55e" : "#3b82f6"),
            borderRadius: 7,
            maxBarThickness: 36
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          indexAxis: "y",
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => ` ${context.raw}% complete` } } },
          scales: {
            x: { beginAtZero: true, max: 100, grid: { color: "#edf1f7" }, ticks: { callback: (value) => `${value}%` } },
            y: { grid: { display: false }, ticks: { color: "#64748b" } }
          }
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    try {
      const workspace = await SL.loadWorkspace();
      render(workspace);
    } catch (error) {
      SL.notify(error.message, "danger");
    }
  });
}());
