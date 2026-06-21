async function testLogin() {
  try {
    const res = await fetch("http://localhost:3000/api/auth/callback/credentials", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        hrmsId: "test",
        password: "test",
        redirect: "false"
      })
    });
    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Headers:", res.headers);
    console.log("Body:", text.substring(0, 500));
  } catch (error) {
    console.error("Fetch failed:", error);
  }
}
testLogin();
