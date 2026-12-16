// Dynamic branch dropdown loader for registration and admin forms
document.addEventListener('DOMContentLoaded', () => {
  const courseSelect = document.getElementById('courseSelect');
  const branchSelect = document.getElementById('branchSelect');
  if (courseSelect && branchSelect) {
    courseSelect.addEventListener('change', async () => {
      const courseId = courseSelect.value;
      branchSelect.innerHTML = '<option value="">Loading branches...</option>';
      if (!courseId) {
        branchSelect.innerHTML = '<option value="">Select Branch</option>';
        return;
      }
      const res = await fetch(`/api/public/branches?courseId=${encodeURIComponent(courseId)}`);
      const branches = await res.json();
      branchSelect.innerHTML = '<option value="">Select Branch</option>';
      branches.forEach((b) => {
        const opt = document.createElement('option');
        opt.value = b.id;
        opt.textContent = `${b.name} (${b.code})`;
        branchSelect.appendChild(opt);
      });
    });
  }
});
