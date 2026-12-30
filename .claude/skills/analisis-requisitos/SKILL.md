---
name: analisis-requisitos
description: Procedimiento para convertir un pedido del usuario en requisitos, criterios de aceptación verificables y un plan de tareas por agente antes de implementar. Usar ante pedidos nuevos o ambiguos, cambios que tocan varias páginas o front y API a la vez, o cuando hace falta aprobación antes de programar.
---

# Análisis de requisitos

## 1. Entender
- **Objetivo**: qué problema del negocio o del cliente resuelve.
- **Usuarios**: cliente minorista (celular), comprador mayorista, el dueño (que atiende por WhatsApp), Google (SEO).
- **Alcance / fuera de alcance**.

## 2. Requisitos
- Funcionales y no funcionales (móvil, modo oscuro, rendimiento con todo el catálogo cargado, imágenes que se ven bien en WhatsApp).
- Reglas de `CLAUDE.md` que aplican (solo venta, WhatsApp como cierre, datos centralizados, CORS simple, sin Service Worker, migraciones numeradas).
- Datos necesarios: ¿existen en un endpoint `/web/*`? ¿Hace falta cambiar la API (`../lubrimec-sys-backend-go`) o una migración que corra el usuario?

## 3. Criterios de aceptación
Formato "Dado / cuando / entonces", verificables. Incluir siempre:
- carga, error de la API (¿hay fallback?), vacío, sin stock;
- celular y escritorio, claro y oscuro;
- qué llega a WhatsApp o a la imagen exportada;
- qué debe saber el asistente después del cambio.

## 4. Riesgos y preguntas
- Riesgos (endpoint publicado que cambia de forma, SEO, gasto del asistente, regresiones en carrito/cotizador/mayorista).
- Preguntas bloqueantes al usuario **antes** de implementar (datos del negocio, textos, decisiones de precio o descuento).

## 5. Plan

| # | Tarea | Agente | Depende de | Archivos |
|---|---|---|---|---|
| 1 | … | … | — | … |

Marcar lo que debe hacer el usuario (correr una migración en Neon, aprobar textos, push). En cambios amplios, esperar aprobación del plan antes de implementar.
