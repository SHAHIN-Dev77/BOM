async function testUpdate() {
  const res = await fetch("http://localhost:3000/api/admin/users/cmotlpmxf00004swrey0a4dh4", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ allowedSeries: "500" })
  });
  console.log(res.status, await res.text());
}
testUpdate();
