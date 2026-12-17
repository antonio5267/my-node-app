db.createUser({
  user: "student",
  pwd: "student_pass_123",
  roles: [
    { role: "readWrite", db: "bbmo_01_23" },
    { role: "readAnyDatabase", db: "admin" }
  ]
});
