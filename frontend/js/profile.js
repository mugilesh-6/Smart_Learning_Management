(function () {
  "use strict";
  let workspace;
  const escape = SL.escapeHTML;

  function skillCard(skill) {
    const level = Number(skill.proficiency_level) || 0;
    const label = level ? ["", "Beginner", "Elementary", "Intermediate", "Advanced", "Expert"][level] : "Not rated";
    return `<div class="skill-row"><span class="icon-square ${level ? "icon-blue" : "icon-orange"}"><i class="bi bi-lightning-charge"></i></span><div class="flex-grow-1 min-w-0"><div class="d-flex flex-wrap justify-content-between gap-2"><strong>${escape(skill.skill_name)}</strong><span class="small muted">${label}</span></div><div class="progress mt-2"><div class="progress-bar" style="width:${level * 20}%"></div></div></div><button class="btn btn-light-border btn-sm" data-remove-skill="${escape(skill.skill_id)}" aria-label="Remove ${escape(skill.skill_name)}"><i class="bi bi-x-lg"></i></button></div>`;
  }

  function render() {
    const learner = workspace.learner;
    document.getElementById("profile-avatar").textContent = SL.initials(learner.name);
    document.getElementById("profile-name").textContent = learner.name;
    document.getElementById("profile-role").textContent = learner.target_role_name || "Choose your career goal";
    document.getElementById("profile-email").textContent = learner.email;
    document.getElementById("profile-phone").textContent = learner.phone || "Not added";
    document.getElementById("profile-created").textContent = learner.created_at ? new Date(learner.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "Recently joined";
    document.getElementById("career-role").textContent = learner.target_role_name || "Choose a target role";
    const role = workspace.roles.find((item) => Number(item.role_id) === Number(learner.target_role_id));
    document.getElementById("career-description").textContent = role?.description || "Select a role to compare your current skills to its requirements.";
    document.getElementById("profile-skills").innerHTML = workspace.skills.length
      ? workspace.skills.filter((skill) => Number(skill.proficiency_level) > 0).map(skillCard).join("")
      : '<div class="empty-state">No skills yet. Add a skill to start building your profile.</div>';
  }

  function editProfile() {
    const roleOptions = workspace.roles.map((role) => `<option value="${escape(role.role_id)}" ${Number(role.role_id) === Number(workspace.learner.target_role_id) ? "selected" : ""}>${escape(role.role_name)}</option>`).join("");
    SL.showModal("Edit your profile", `<form><div class="mb-3"><label class="form-label" for="edit-name">Full name</label><input class="form-control" id="edit-name" name="name" value="${escape(workspace.learner.name)}" maxlength="120" required></div><div class="mb-3"><label class="form-label" for="edit-email">Email address</label><input class="form-control" id="edit-email" name="email" type="email" value="${escape(workspace.learner.email)}" required></div><div class="mb-3"><label class="form-label" for="edit-phone">Phone number <span class="muted fw-normal">(this browser only)</span></label><input class="form-control" id="edit-phone" name="phone" type="tel" value="${escape(workspace.learner.phone || "")}"></div><div><label class="form-label" for="edit-role">Target career role</label><select class="form-select" id="edit-role" name="target_role_id"><option value="">Choose a role</option>${roleOptions}</select></div></form>`, async (form) => {
      const name = String(form.get("name")).trim();
      const email = String(form.get("email")).trim();
      const roleValue = form.get("target_role_id");
      const changes = { name, email, target_role_id: roleValue ? Number(roleValue) : null };
      await SL.mutate("/learners/me", { method: "PATCH", body: JSON.stringify(changes) }, (state) => {
        state.learner = { ...state.learner, ...changes, target_role_name: workspace.roles.find((item) => Number(item.role_id) === changes.target_role_id)?.role_name || null };
        const selectedRole = workspace.roles.find((item) => Number(item.role_id) === changes.target_role_id);
        if (selectedRole?.requirements) state.requiredSkills = selectedRole.requirements;
        else if (!changes.target_role_id) state.requiredSkills = [];
      }, "Profile updated");
      localStorage.removeItem(`smartlearn.phone.${workspace.learner.email.toLowerCase()}`);
      if (String(form.get("phone") || "").trim()) localStorage.setItem(`smartlearn.phone.${email.toLowerCase()}`, String(form.get("phone")).trim());
      const demo = SL.demoData();
      demo.learner.phone = String(form.get("phone") || "").trim();
      demo.learner = { ...demo.learner, ...changes };
      const selectedRole = workspace.roles.find((item) => Number(item.role_id) === changes.target_role_id);
      if (selectedRole?.requirements) demo.requiredSkills = selectedRole.requirements;
      else if (!changes.target_role_id) demo.requiredSkills = [];
      SL.saveDemo(demo);
      workspace = await SL.loadWorkspace();
      workspace.learner.phone = localStorage.getItem(`smartlearn.phone.${email.toLowerCase()}`) || demo.learner.phone;
      render();
    });
  }

  function addSkill() {
    const existing = new Set(workspace.skills.filter((item) => Number(item.proficiency_level) > 0).map((item) => Number(item.skill_id)));
    const options = workspace.skills.filter((item) => !existing.has(Number(item.skill_id))).map((skill) => `<option value="${escape(skill.skill_id)}">${escape(skill.skill_name)}</option>`).join("");
    if (!options) {
      SL.notify("You already have every skill in the catalog.", "warning");
      return;
    }
    SL.showModal("Add a skill", `<form><div class="mb-3"><label class="form-label" for="skill-choice">Skill</label><select class="form-select" name="skill_id" id="skill-choice" required>${options}</select></div><div><label class="form-label" for="skill-level">Your proficiency</label><select class="form-select" name="proficiency_level" id="skill-level" required><option value="1">1 · Beginner</option><option value="2">2 · Elementary</option><option value="3" selected>3 · Intermediate</option><option value="4">4 · Advanced</option><option value="5">5 · Expert</option></select></div></form>`, async (form) => {
      const id = Number(form.get("skill_id"));
      const level = Number(form.get("proficiency_level"));
      await SL.mutate(`/learners/me/skills/${id}`, { method: "PUT", body: JSON.stringify({ proficiency_level: level }) }, (state) => {
        const skill = state.skills.find((item) => Number(item.skill_id) === id);
        if (skill) skill.proficiency_level = level;
      }, "Skill added");
      workspace = await SL.loadWorkspace();
      render();
    }, "Add skill");
  }

  document.addEventListener("click", async (event) => {
    if (event.target.closest("#edit-profile")) editProfile();
    if (event.target.closest("#add-skill")) addSkill();
    const remove = event.target.closest("[data-remove-skill]");
    if (!remove) return;
    const id = Number(remove.dataset.removeSkill);
    const skill = workspace.skills.find((item) => Number(item.skill_id) === id);
    SL.showModal("Remove this skill?", `<p class="mb-0">Remove <strong>${escape(skill?.skill_name)}</strong> from your skill profile? Your career readiness will be recalculated.</p>`, async () => {
      await SL.mutate(`/learners/me/skills/${id}`, { method: "DELETE" }, (state) => {
        const item = state.skills.find((entry) => Number(entry.skill_id) === id);
        if (item) item.proficiency_level = 0;
      }, "Skill removed");
      workspace = await SL.loadWorkspace();
      render();
    }, "Remove skill");
  });

  document.addEventListener("DOMContentLoaded", async () => {
    try {
      workspace = await SL.loadWorkspace();
      render();
    } catch (error) {
      SL.notify(error.message, "danger");
    }
  });
}());
