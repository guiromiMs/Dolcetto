document.addEventListener("DOMContentLoaded", () => {
    const formUsuario = document.querySelector(".usuarios-formulario");
    const chipConteo = document.querySelector(".chip-conteo");
    const tbodyUsuarios = document.querySelector(".usuarios-tabla tbody");

    let ultimoEstadoJSON = "";

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[c]);
    }

    function formatearRol(rol) {
        const limpio = String(rol || "").trim().toLowerCase();
        if (limpio === "admin" || limpio === "administrador") return "Administrador";
        if (limpio === "operador") return "Operador";
        return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : "—";
    }

    function renderizarTablaUsuarios(usuarios) {
        tbodyUsuarios.innerHTML = "";
        const total = usuarios.length;
        chipConteo.textContent = `${total} ${total === 1 ? "usuario" : "usuarios"}`;

        if (total === 0) {
            tbodyUsuarios.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; padding: 1.25rem;">
                        No hay usuarios registrados.
                    </td>
                </tr>
            `;
            return;
        }

        usuarios.forEach((u) => {
            const estaActivo = Number(u.activo) === 1;
            const claseEstado = estaActivo ? "activo" : "inactivo";
            const textoEstado = estaActivo ? "Activo" : "Inactivo";
            const nombreCompleto = String(u.nombre_completo || u.nombre || "").trim() || "—";
            const rolTexto = formatearRol(u.rol);

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${Number(u.id)}</td>
                <td>${escaparHTML(u.usuario)}</td>
                <td>••••••••</td>
                <td>${escaparHTML(nombreCompleto)}</td>
                <td><span class="etiqueta_estado ${claseEstado}">${textoEstado}</span></td>
                <td>${escaparHTML(rolTexto)}</td>
                <td class="col-acciones">
                    <div class="usuarios-acciones">
                        <button type="button" class="btn-tabla-editar" data-id="${Number(u.id)}" title="Editar">
                            <img src="imagenes/lapiz.png" alt="Editar" class="icono_btn">
                        </button>
                        <button type="button" class="btn-tabla-eliminar" data-id="${Number(u.id)}">Eliminar</button>
                    </div>
                </td>
            `;
            tbodyUsuarios.appendChild(tr);
        });
    }

    async function cargarUsuarios() {
        try {
            const resp = await fetch("/api/usuarios", { cache: "no-store" });
            const datos = await resp.json();

            if (!resp.ok || !datos.ok) {
                throw new Error(datos.mensaje || "Error al cargar usuarios.");
            }

            const lista = datos.usuarios || [];
            const estadoActualJSON = JSON.stringify(lista);

            // Redibuja la tabla solo si cambió algún dato, rol o estado en la base de datos
            if (estadoActualJSON !== ultimoEstadoJSON) {
                ultimoEstadoJSON = estadoActualJSON;
                renderizarTablaUsuarios(lista);
            }
        } catch (error) {
            console.error("Error al consultar usuarios:", error);
            if (!ultimoEstadoJSON) {
                tbodyUsuarios.innerHTML = `
                    <tr>
                        <td colspan="7" style="text-align: center; padding: 1.25rem; color: #b42318;">
                            No se pudieron cargar los usuarios desde la base de datos.
                        </td>
                    </tr>
                `;
            }
        }
    }

    if (formUsuario) {
        formUsuario.addEventListener("submit", (e) => {
            e.preventDefault();
        });
    }

    // Carga inicial y refresco automático en tiempo real
    cargarUsuarios();
    window.addEventListener("focus", cargarUsuarios);
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) cargarUsuarios();
    });
    setInterval(cargarUsuarios, 3000);
});