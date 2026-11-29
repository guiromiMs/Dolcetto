document.addEventListener("DOMContentLoaded", () => {
    const formUsuario = document.querySelector(".usuarios-formulario");
    const chipConteo = document.querySelector(".chip-conteo");
    const tbodyUsuarios = document.querySelector(".usuarios-tabla tbody");

    function renderizarTablaUsuarios(usuarios) {
        tbodyUsuarios.innerHTML = "";
        const total = usuarios.length;
        chipConteo.textContent = `${total} usuarios`;

        if (total === 0) {
            tbodyUsuarios.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 1.25rem;">
                        No hay usuarios registrados.
                    </td>
                </tr>
            `;
            return;
        }

        usuarios.forEach((u) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${u.id}</td>
                <td>${u.usuario}</td>
                <td>••••••••</td>
                <td class="col-acciones">
                  <div class="usuarios-acciones">
                    <button type="button" class="btn-tabla-editar" title="Editar">
                        <img src="imagenes/lapiz.png" alt="Editar" class="icono_btn">
                    </button>
                    <button type="button" class="btn-tabla-eliminar">Eliminar</button>
                  </div>
                </td>
            `;
            tbodyUsuarios.appendChild(tr);
        });
    }

    async function cargarUsuarios() {
        try {
            const resp = await fetch("/api/usuarios");
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al cargar usuarios.");
            }

            renderizarTablaUsuarios(datos.usuarios || []);
        } catch (error) {
            console.error("Error al consultar usuarios:", error);
            tbodyUsuarios.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudieron cargar los usuarios desde la base de datos.
                    </td>
                </tr>
            `;
        }
    }

    if (formUsuario) {
        formUsuario.addEventListener("submit", (e) => {
            e.preventDefault();
        });
    }

    cargarUsuarios();
    window.addEventListener("focus", cargarUsuarios);
});