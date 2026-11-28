document.addEventListener("DOMContentLoaded", () => {
    const tarjetas = document.querySelectorAll(".usuarios-tarjeta");
    const tarjetaFormulario = tarjetas[0];
    const tablaUsuarios = document.querySelector(".usuarios-tabla");
    const chipConteo = document.querySelector(".chip-conteo");
    const tbodyUsuarios = tablaUsuarios.querySelector("tbody");

    // Ocultar formulario de agregar/editar usuario
    if (tarjetaFormulario) {
        tarjetaFormulario.style.display = "none";
    }

    // Ocultar encabezado de la columna "Acciones"
    const thAcciones = tablaUsuarios.querySelector("th.col-acciones");
    if (thAcciones) {
        thAcciones.style.display = "none";
    }

    function renderizarTablaUsuarios(usuarios) {
        tbodyUsuarios.innerHTML = "";
        const total = usuarios.length;
        chipConteo.textContent = total === 1 ? "1 usuario" : `${total} usuarios`;

        if (total === 0) {
            tbodyUsuarios.innerHTML = `
                <tr>
                    <td colspan="3" style="text-align: center; padding: 1.25rem;">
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
                <td>${u.usuario} ${u.rol === "admin" ? '<span class="chip chip_ok">Admin</span>' : ""}</td>
                <td>••••••••</td>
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
                    <td colspan="3" style="text-align: center; padding: 1.25rem; color: #b42318;">
                        No se pudieron cargar los usuarios desde la base de datos.
                    </td>
                </tr>
            `;
        }
    }

    cargarUsuarios();
    window.addEventListener("focus", cargarUsuarios);
});