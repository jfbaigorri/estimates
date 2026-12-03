# Estimaciones / Estimates

Versión bilingüe para alojamiento estático. Descomprime el ZIP y sube los archivos a la raíz del repositorio. Retira el antiguo `catalogo.js` de la rama publicada y vuelve a desplegar. Si el catálogo anterior estuvo accesible, puede quedar en el historial o en copias ajenas.

Abre el sitio por HTTPS o prueba en tu equipo ejecutando `python3 -m http.server 8000` en la carpeta descomprimida y visitando `http://localhost:8000`.

`catalogo.enc` está cifrado con AES-256-GCM. La clave se deriva con PBKDF2-SHA-256, 600 000 iteraciones y una sal aleatoria. La contraseña se entrega aparte. Compártela por un canal separado del repositorio.

El navegador descifra el catálogo en memoria. Cualquier persona con la contraseña puede recuperar el catálogo completo. El cifrado protege esta copia frente a alguien que descarga el archivo sin conocer la contraseña.
