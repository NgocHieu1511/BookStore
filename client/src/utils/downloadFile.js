export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Thu hồi sau khi trình duyệt đã nhận URL tải; thu hồi đồng bộ có thể làm tải file thất bại ở một số browser.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}