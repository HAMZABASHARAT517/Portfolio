// The form writes an email. Nothing is sent or stored by this site.
const $ = id => document.getElementById(id), TO = "ch7777467@gmail.com";
const draft = () => ({
  subject: `${$("topic").value}${$("from").value.trim() ? ` from ${$("from").value.trim()}` : ""}`,
  body: $("message").value.trim(),
});
$("write").addEventListener("submit", e => {
  e.preventDefault();
  const d = draft();
  location.href = `mailto:${TO}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
  $("status").textContent = `Your email app should open with the message ready to send. If it does not, copy the text and send it to ${TO}.`;
});
$("copy").addEventListener("click", async () => {
  const d = draft();
  try {
    await navigator.clipboard.writeText(`To: ${TO}\nSubject: ${d.subject}\n\n${d.body}`);
    $("status").textContent = "Copied. Paste it into any email app.";
  } catch { $("status").textContent = `Copying is blocked here. Select the text and send it to ${TO}.`; }
});
