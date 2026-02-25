require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// PARA CORREOS
const nodemailer = require('nodemailer');
app.use(express.urlencoded({ extended: true }));
const { body, validationResult } = require('express-validator');

const axios = require('axios');

const transporter = nodemailer.createTransport({
  host: "falafnegocios.com", // tu servidor SMTP
  port: 587,                      // 465 = SSL | 587 = TLS
  secure: false,                   // true si es 465
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  tls: {
    rejectUnauthorized: false
  }
});

// Motor de vistas
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Archivos estáticos
app.use(express.static(path.join(__dirname, 'public')));


function getBaseData() {
  return {
    titulo: 'Fala<span class="flip">F</span> Negocios',
    slogan: 'Hazlo Fácil',
    descripcion: 'En <span className="font-semibold">Fala<span class="flip">F</span> Negocios</span> ayudamos a empresas y emprendedores a optimizar sus procesos tecnológicos. Brindamos servicios confiables de soporte técnico y desarrollamos soluciones de software diseñadas para mejorar la administración, el control y la productividad de tu negocio. Soluciones digitales simples, potentes y modernas.',
    servicios: [
      {
        titulo: 'Instalación de Software',
        descripcion: 'Configuramos e instalamos el software que tu empresa necesita para trabajar de forma segura y eficiente.'
      },
      {
        titulo: 'Mantenimiento de Equipos',
        descripcion: 'Mantenimiento preventivo y correctivo de computadoras, asegurando mejor rendimiento y mayor vida útil.'
      },
      {
        titulo: 'Sistema ERP para Negocios',
        descripcion: 'Solución de software integral para PYMES: control de inventarios, punto de venta con facturación CFID 4.0 y gestión de multisucursales y multialmacenes.'
      }
    ],
    porquenosotros:[
      {
        titulo: 'Atención Personalizada',
        descripcion: 'Cada cliente recibe soporte y soluciones adaptadas a sus necesidades.'
      },
      {
        titulo: 'Soluciones a Medida',
        descripcion: 'Ofrecemos software y mantenimiento pensado para tu negocio.'
      },
      {
        titulo: 'Soporte Confiable',
        descripcion: 'Estamos disponibles para ayudarte siempre que tu negocio lo necesite.'
      },{
        titulo: 'Tecnollogía Fácil',
        descripcion: 'Software intuitivo y práctico, sin complicaciones para tu equipo.'
      }
    ]
  };
}

function renderIndex(res, extraData = {}) {
  res.render('index', {
    ...getBaseData(),
    errores: [],
    datos: {},
    query: {},
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY,
    ...extraData
  });
}

// Ruta principal
app.get('/', (req, res) => {
  res.render('index', {
    ...getBaseData(),
    query: req.query,
    errores: [],
    datos: {},
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY
  });
});

// PARA CORREOS
app.post(
  '/contacto',

  // 🔎 Reglas de validación
  [
    body('nombre')
      .trim()
      .isLength({ min: 3 })
      .withMessage('El nombre debe tener al menos 3 caracteres.')
      .escape(),

    body('email')
      .trim()
      .isEmail()
      .withMessage('Debe ingresar un correo válido.')
      .normalizeEmail(),

    body('mensaje')
      .trim()
      .isLength({ min: 10 })
      .withMessage('El mensaje debe tener al menos 10 caracteres.')
      .escape()
  ],

  async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).render('index', {
        ...getBaseData(),
        errores: errors.array(),
        datos: req.body,
        query: {}
      });
    }

    const { nombre, email, mensaje } = req.body;
    
    const captcha = req.body['cf-turnstile-response'];

    if (!captcha) {
      return renderIndex(res, {
        errores: [{ msg: "Debes verificar que no eres un robot." }],
        datos: req.body
      });
    }

    try {
      const response = await axios.post(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          secret: process.env.TURNSTILE_SECRET_KEY,
          response: captcha
        }
      );

      if (!response.data.success) {
        return renderIndex(res, {
          errores: [{ msg: "Verificación CAPTCHA fallida." }],
          datos: req.body
        });
      }

    } catch (err) {
      console.error("Error Turnstile:", err.response?.data || err.message);
      return renderIndex(res, {
        errores: [{ msg: "Error verificando CAPTCHA." }],
        datos: req.body
      });
    }

    try {
      await transporter.sendMail({
        from: email,
        to: 'ventas@falafnegocios.com',
        subject: `Nuevo mensaje de ${nombre}`,
        html: `
          <h2>Nuevo contacto</h2>
          <p><strong>Nombre:</strong> ${nombre}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Mensaje:</strong><br>${mensaje}</p>
        `
      });

      res.redirect('/?enviado=true');
    } catch (error) {
      console.error(error);
      res.redirect('/?error=true');
    }
  }
);

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});