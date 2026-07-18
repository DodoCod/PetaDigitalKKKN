// Mengubah ukuran & kompres gambar di browser sebelum dikirim ke server,
// supaya upload lebih cepat dan tidak memakan banyak kuota Drive.
export function kompresGambar(file, maxLebar = 1280, kualitas = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const skala = Math.min(1, maxLebar / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * skala;
        canvas.height = img.height * skala;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", kualitas));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
