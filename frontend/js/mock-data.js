window.SmartLearnData = {
  learner: {
    learner_id: 1,
    name: "Aarav Sharma",
    email: "aarav.sharma@example.com",
    phone: "+91 98765 43210",
    target_role_id: 3,
    target_role_name: "Data Analyst",
    created_at: "2026-08-10T08:15:00.000Z",
    updated_at: "2026-12-01T08:15:00.000Z"
  },
  roles: [
    { role_id: 1, role_name: "Backend Developer", description: "Build reliable APIs, services and data systems.", requirements: [{ skill_id: 2, skill_name: "SQL", required_level: 4 }, { skill_id: 6, skill_name: "Data Visualization", required_level: 2 }, { skill_id: 7, skill_name: "Git & Version Control", required_level: 3 }] },
    { role_id: 2, role_name: "Full Stack Developer", description: "Create complete web applications from UI to API.", requirements: [{ skill_id: 1, skill_name: "Python", required_level: 3 }, { skill_id: 2, skill_name: "SQL", required_level: 3 }, { skill_id: 7, skill_name: "Git & Version Control", required_level: 4 }] },
    { role_id: 3, role_name: "Data Analyst", description: "Turn data into clear, actionable business insights.", requirements: [{ skill_id: 1, skill_name: "Python", required_level: 3 }, { skill_id: 2, skill_name: "SQL", required_level: 4 }, { skill_id: 3, skill_name: "Excel", required_level: 3 }, { skill_id: 4, skill_name: "Statistics", required_level: 4 }, { skill_id: 5, skill_name: "Power BI", required_level: 4 }, { skill_id: 6, skill_name: "Data Visualization", required_level: 3 }, { skill_id: 7, skill_name: "Git & Version Control", required_level: 2 }] },
    { role_id: 4, role_name: "Machine Learning Engineer", description: "Build, evaluate and deploy machine learning systems.", requirements: [{ skill_id: 1, skill_name: "Python", required_level: 5 }, { skill_id: 4, skill_name: "Statistics", required_level: 4 }, { skill_id: 8, skill_name: "Machine Learning", required_level: 5 }] },
    { role_id: 5, role_name: "DevOps Engineer", description: "Automate delivery, infrastructure and cloud operations.", requirements: [{ skill_id: 1, skill_name: "Python", required_level: 2 }, { skill_id: 7, skill_name: "Git & Version Control", required_level: 4 }] }
  ],
  skills: [
    { skill_id: 1, skill_name: "Python", description: "Programming and data analysis", proficiency_level: 4 },
    { skill_id: 2, skill_name: "SQL", description: "Relational databases and queries", proficiency_level: 4 },
    { skill_id: 3, skill_name: "Excel", description: "Spreadsheets and data modeling", proficiency_level: 3 },
    { skill_id: 4, skill_name: "Statistics", description: "Probability and statistical inference", proficiency_level: 0 },
    { skill_id: 5, skill_name: "Power BI", description: "Interactive business intelligence dashboards", proficiency_level: 0 },
    { skill_id: 6, skill_name: "Data Visualization", description: "Charts, dashboards and data storytelling", proficiency_level: 2 },
    { skill_id: 7, skill_name: "Git & Version Control", description: "Version control and collaboration", proficiency_level: 2 },
    { skill_id: 8, skill_name: "Machine Learning", description: "Predictive modeling and evaluation", proficiency_level: 0 }
  ],
  requiredSkills: [
    { skill_id: 1, skill_name: "Python", required_level: 3 },
    { skill_id: 2, skill_name: "SQL", required_level: 4 },
    { skill_id: 3, skill_name: "Excel", required_level: 3 },
    { skill_id: 4, skill_name: "Statistics", required_level: 4 },
    { skill_id: 5, skill_name: "Power BI", required_level: 4 },
    { skill_id: 6, skill_name: "Data Visualization", required_level: 3 },
    { skill_id: 7, skill_name: "Git & Version Control", required_level: 2 }
  ],
  courses: [
    { course_id: 1, course_name: "Applied Statistics for Data Science", description: "Build confidence with probability, hypothesis testing and regression using practical examples.", duration: 20, difficulty_level: "Intermediate", category: "Data Analytics", icon: "bi-bar-chart-line", skills: ["Statistics", "Python"] },
    { course_id: 2, course_name: "Data Visualization & BI Analytics", description: "Design clear dashboards, choose effective charts and communicate insights with confidence.", duration: 16, difficulty_level: "Intermediate", category: "Business Intelligence", icon: "bi-pie-chart", skills: ["Power BI", "Data Visualization"] },
    { course_id: 3, course_name: "Power BI: From Data to Dashboard", description: "Connect data sources, build a semantic model and publish an interactive Power BI report.", duration: 12, difficulty_level: "Beginner", category: "Business Intelligence", icon: "bi-grid-1x2", skills: ["Power BI", "Data Visualization"] },
    { course_id: 4, course_name: "SQL for Analytics", description: "Write analytical queries using joins, window functions and common table expressions.", duration: 14, difficulty_level: "Intermediate", category: "Data Analytics", icon: "bi-database", skills: ["SQL"] },
    { course_id: 5, course_name: "Practical Machine Learning", description: "Explore feature engineering, model selection and evaluation through guided projects.", duration: 35, difficulty_level: "Advanced", category: "Data Science", icon: "bi-cpu", skills: ["Machine Learning", "Python", "Statistics"] },
    { course_id: 6, course_name: "Python for Data Analysis", description: "Use Python to clean, explore and explain real-world datasets.", duration: 18, difficulty_level: "Beginner", category: "Data Analytics", icon: "bi-code-slash", skills: ["Python", "Data Visualization"] }
  ],
  enrollments: [
    { enrollment_id: 1, course_id: 4, course_name: "SQL for Analytics", status: "completed", progress_percentage: 100, enrolled_at: "2026-10-01T10:00:00.000Z", completed_at: "2026-10-19T10:00:00.000Z" },
    { enrollment_id: 2, course_id: 6, course_name: "Python for Data Analysis", status: "in_progress", progress_percentage: 68, enrolled_at: "2026-11-12T10:00:00.000Z", completed_at: null },
    { enrollment_id: 3, course_id: 2, course_name: "Data Visualization & BI Analytics", status: "in_progress", progress_percentage: 35, enrolled_at: "2026-12-02T10:00:00.000Z", completed_at: null }
  ],
  assessment_results: [
    { result_id: 1, assessment_name: "SQL Query Challenge", course_name: "SQL for Analytics", score: 18, total_marks: 20, score_percentage: 90, attempted_at: "2026-10-18T10:00:00.000Z" },
    { result_id: 2, assessment_name: "Python Fundamentals", course_name: "Python for Data Analysis", score: 16, total_marks: 20, score_percentage: 80, attempted_at: "2026-12-10T10:00:00.000Z" }
  ],
  activity: [
    { title: "Completed SQL for Analytics", detail: "Course completed · 100%", time: "2 weeks ago", icon: "bi-check-circle", tone: "success" },
    { title: "Passed Python Fundamentals", detail: "Assessment score · 80%", time: "Dec 10", icon: "bi-award", tone: "primary" },
    { title: "Started Data Visualization", detail: "Course enrolled · 35% complete", time: "Dec 2", icon: "bi-play-circle", tone: "warning" },
    { title: "Updated career goal", detail: "Target role · Data Analyst", time: "Nov 28", icon: "bi-bullseye", tone: "muted" }
  ],
  trainerCourses: [
    { course_id: 21, course_name: "Data Storytelling Essentials", category: "Analytics", duration: 14, students: 34, status: "Published", updated: "Dec 18" },
    { course_id: 22, course_name: "SQL for Business Decisions", category: "Data", duration: 18, students: 28, status: "Published", updated: "Dec 12" },
    { course_id: 23, course_name: "Dashboard Design Workshop", category: "Visualization", duration: 8, students: 0, status: "Draft", updated: "Dec 20" }
  ],
  admin: {
    learners: [
      { name: "Aarav Sharma", email: "aarav.sharma@example.com", role: "Data Analyst", status: "Active" },
      { name: "Priya Nair", email: "priya.nair@example.com", role: "Full Stack Developer", status: "Active" },
      { name: "Rohan Mehta", email: "rohan.mehta@example.com", role: "Data Analyst", status: "Active" },
      { name: "Ananya Iyer", email: "ananya.iyer@example.com", role: "Machine Learning Engineer", status: "Pending" }
    ],
    trainers: [
      { name: "Dr. Kavita Rao", email: "kavita.rao@smartlearn.edu", specialty: "Data Science", status: "Active" },
      { name: "Arjun Menon", email: "arjun.menon@smartlearn.edu", specialty: "Web Development", status: "Active" }
    ]
  }
};
