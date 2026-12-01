const groups = [
  {
    "numero": "01",
    "id": "escritorio",
    "nombre": "Escritorio y trabajo",
    "modelos": [
      {
        "id": "estacion-edc",
        "nombre": "Estación de bolsillo",
        "descripcion": "Bandeja con zonas para llaves, billetera y reloj."
      },
      {
        "id": "bandejas-modulares",
        "nombre": "Bandejas modulares",
        "descripcion": "Tres bandejas independientes para disponer en fila."
      },
      {
        "id": "portatarjetas",
        "nombre": "Portatarjetas",
        "descripcion": "Base inclinada con respaldo para tarjetas."
      },
      {
        "id": "peine-cables",
        "nombre": "Peine para cables",
        "descripcion": "Cuatro ranuras abiertas para guiar cables."
      }
    ]
  },
  {
    "numero": "02",
    "id": "gamer",
    "nombre": "Gamer",
    "modelos": [
      {
        "id": "soporte-gamer",
        "nombre": "Soporte para mando y auriculares",
        "descripcion": "Cuna para un mando y brazo lateral de apoyo para auriculares."
      },
      {
        "id": "doble-mando",
        "nombre": "Base para dos mandos",
        "descripcion": "Dos cunas abiertas de escritorio."
      },
      {
        "id": "cartuchos",
        "nombre": "Exhibidor de cartuchos",
        "descripcion": "Exhibidor escalonado de tres ranuras."
      },
      {
        "id": "riel-cables",
        "nombre": "Riel para cables bajo escritorio",
        "descripcion": "Canal abierto con orejas perforadas de montaje."
      }
    ]
  },
  {
    "numero": "03",
    "id": "mate-cafe",
    "nombre": "Mate y café",
    "modelos": [
      {
        "id": "estacion-matera",
        "nombre": "Estación para mate y termo",
        "descripcion": "Bandeja con dos alojamientos y zona para accesorios."
      },
      {
        "id": "secador-mate",
        "nombre": "Secador de mate",
        "descripcion": "Apoyo invertido ventilado con bandeja colectora separada."
      },
      {
        "id": "capsulas",
        "nombre": "Organizador de cápsulas",
        "descripcion": "Bandeja horizontal con seis pozos."
      },
      {
        "id": "portafiltros",
        "nombre": "Portafiltros",
        "descripcion": "Exhibidor abierto para filtros de café secos."
      }
    ]
  },
  {
    "numero": "04",
    "id": "plantas",
    "nombre": "Plantas",
    "modelos": [
      {
        "id": "maceta-plato",
        "nombre": "Maceta con plato",
        "descripcion": "Maceta drenante y plato separado con asiento."
      },
      {
        "id": "propagador",
        "nombre": "Propagador para tubos",
        "descripcion": "Tres alojamientos para tubos de Ø18 mm nominales."
      },
      {
        "id": "trepador",
        "nombre": "Trepador modular",
        "descripcion": "Dos piezas de celosía con encastres laterales."
      },
      {
        "id": "etiquetas-huerta",
        "nombre": "Etiquetas para huerta",
        "descripcion": "Tres estacas para identificar plantas."
      }
    ]
  },
  {
    "numero": "05",
    "id": "taller",
    "nombre": "Taller y organización",
    "modelos": [
      {
        "id": "soporte-herramientas",
        "nombre": "Soporte de herramientas",
        "descripcion": "Tres alojamientos para herramientas de mano y dos fijaciones."
      },
      {
        "id": "bandejas-tornillos",
        "nombre": "Bandejas apilables para tornillos",
        "descripcion": "Tres bandejas con patas y encastres superiores."
      },
      {
        "id": "separadores-cajon",
        "nombre": "Separadores para cajón",
        "descripcion": "Dos divisores ranurados que se cruzan."
      },
      {
        "id": "modulo-panel",
        "nombre": "Módulo para panel perforado",
        "descripcion": "Cazoleta con respaldo perforado para el panel."
      }
    ]
  },
  {
    "numero": "06",
    "id": "viajes-auto",
    "nombre": "Viajes y auto",
    "modelos": [
      {
        "id": "consola",
        "nombre": "Organizador para consola",
        "descripcion": "Bandeja de perfil redondeado con dos divisiones."
      },
      {
        "id": "guantera",
        "nombre": "Divisor para guantera",
        "descripcion": "Módulo bajo con tres espacios."
      },
      {
        "id": "estuche-viaje",
        "nombre": "Estuche de viaje para cables",
        "descripcion": "Caja con alojamiento interior y tapa separada."
      },
      {
        "id": "bandeja-viaje",
        "nombre": "Bandeja para objetos chicos",
        "descripcion": "Bandeja compacta con borde redondeado."
      }
    ]
  },
  {
    "numero": "07",
    "id": "juegos-adultos",
    "nombre": "Juegos para adultos",
    "modelos": [
      {
        "id": "truquera",
        "nombre": "Truquera con anotador",
        "descripcion": "Estuche para cartas y contador de dos filas con fichas."
      },
      {
        "id": "torre-dados",
        "nombre": "Torre para dados",
        "descripcion": "Torre de tres rampas con bandeja receptora y frente para montar."
      },
      {
        "id": "bandeja-fichas",
        "nombre": "Bandeja de fichas",
        "descripcion": "Tres canales para organizar fichas de mesa."
      },
      {
        "id": "tablero-viaje",
        "nombre": "Tablero de viaje",
        "descripcion": "Mini tablero cuadriculado, piezas y tapa separada."
      }
    ]
  },
  {
    "numero": "08",
    "id": "comercios-eventos",
    "nombre": "Comercios y eventos",
    "modelos": [
      {
        "id": "atril-qr",
        "nombre": "Atril para QR",
        "descripcion": "Soporte inclinado para aplicar una etiqueta QR propia."
      },
      {
        "id": "cartel-mostrador",
        "nombre": "Cartel de mostrador",
        "descripcion": "Cartel con nombre editable y pie de exhibición."
      },
      {
        "id": "numero-mesa",
        "nombre": "Número de mesa",
        "descripcion": "Placa vertical para una mesa con número editable."
      },
      {
        "id": "exhibidor-precios",
        "nombre": "Exhibidor de precios",
        "descripcion": "Carril inclinado con ranura para tarjeta intercambiable."
      }
    ]
  },
  {
    "numero": "09",
    "id": "universo-mixos",
    "nombre": "Universo Mixos",
    "modelos": [
      {
        "id": "uma-portalapices",
        "nombre": "Portalápices de Uma",
        "descripcion": "Jarrita decorativa con asa y retrato de Uma."
      },
      {
        "id": "mora-notas",
        "nombre": "Porta notas de Mora",
        "descripcion": "Organizador abierto para notas con retrato de Mora."
      },
      {
        "id": "tilo-maceta",
        "nombre": "Mini maceta de Tilo",
        "descripcion": "Maceta compacta con drenaje y retrato de Tilo."
      },
      {
        "id": "nilo-tesoros",
        "nombre": "Caja de tesoros de Nilo",
        "descripcion": "Caja con tapa y retrato de Nilo."
      },
      {
        "id": "mixo-estacion",
        "nombre": "Estación matera de Mixo",
        "descripcion": "Bandeja para mate y termo con retrato de Mixo."
      }
    ]
  }
];