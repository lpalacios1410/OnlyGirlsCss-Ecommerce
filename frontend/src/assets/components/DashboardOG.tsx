import { useEffect, useState } from "react";
import { createProduct } from "../../lib/api";
import {
  ACCEPTED_IMAGE_TYPES,
  safeDeleteProductImage,
  uploadProductImage,
  validateImage,
} from "../../lib/storage";
import { addMedida } from "../../lib/medidas";
import {
  CATEGORIAS,
  tipoUsaMedidas,
  unidadMedida,
} from "../../lib/categorias";

interface MedidaEntry {
  medida: string;
  precio: number;
}

interface DashboardFormData {
  nombre: string;
  tipo: string;
  precio: string;
  descripcion: string;
  disponible: boolean;
  medidas: MedidaEntry[];
  image_url: string;
}

export default function DashboardOg() {
  const [formData, setFormData] = useState<DashboardFormData>({
    nombre: "",
    tipo: "",
    precio: "",
    descripcion: "",
    disponible: true,
    medidas: [],
    image_url: "",
  });

  const [medidaInput, setMedidaInput] = useState("");
  const [medidaPrecioInput, setMedidaPrecioInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // Liberar el object URL de la previsualización al cambiar o desmontar
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value, type } = e.target;
    const isCheckbox = type === "checkbox";
    const checked = isCheckbox ? (e.target as HTMLInputElement).checked : false;
    const val =
      type === "checkbox"
        ? checked
        : name === "precio"
          ? Number(value)
          : value;

    setFormData((prev) => {
      const newData = { ...prev, [name]: val };
      if (name === "tipo") {
        // Al cambiar de categoría se limpian las medidas: cada categoría
        // usa su propia unidad (CM para peluches, ML para termos).
        newData.medidas = [];
      }
      return newData;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    const invalid = file ? validateImage(file) : null;
    if (invalid) {
      alert(invalid);
      e.target.value = "";
      setSelectedFile(null);
      setPreviewUrl("");
      return;
    }
    setSelectedFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl("");
    }
  };

  const agregarMedida = () => {
    setFormData((prev) => ({
      ...prev,
      medidas: addMedida(prev.medidas, medidaInput, medidaPrecioInput),
    }));
    setMedidaInput("");
    setMedidaPrecioInput("");
  };

  const eliminarMedida = (idx: number) => {
    setFormData({
      ...formData,
      medidas: formData.medidas.filter((_, i) => i !== idx),
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.tipo) {
      alert("Debes seleccionar una categoría");
      return;
    }

    if (!selectedFile) {
      alert("Debes seleccionar una imagen");
      return;
    }

    if (tipoUsaMedidas(formData.tipo)) {
      if (formData.medidas.length === 0) {
        alert("Debes agregar al menos una medida con su precio");
        return;
      }
    } else {
      const precioVal = Number(formData.precio);
      if (!precioVal || precioVal <= 0) {
        alert("Debes ingresar un precio válido");
        return;
      }
    }

    setLoading(true);

    let imageUrl: string | null = null;
    try {
      imageUrl = await uploadProductImage(selectedFile);

      const precio = tipoUsaMedidas(formData.tipo)
        ? Math.min(...formData.medidas.map((m) => m.precio))
        : Number(formData.precio);

      const payload = {
        ...formData,
        image_url: imageUrl,
        precio,
      };

      await createProduct(payload);
      imageUrl = null; // ya pertenece al producto
      alert("Producto creado con éxito en OnlyGirlsCcs!");
      (e.target as HTMLFormElement).reset();
      setFormData({
        nombre: "",
        tipo: "",
        precio: "",
        descripcion: "",
        disponible: true,
        medidas: [],
        image_url: "",
      });
      setSelectedFile(null);
      setPreviewUrl("");
    } catch (error) {
      // Si el producto no se creó, no dejar la imagen huérfana en el bucket
      await safeDeleteProductImage(imageUrl);
      const message =
        error instanceof Error ? error.message : "Error del servidor";
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const precioPreview =
    tipoUsaMedidas(formData.tipo) && formData.medidas.length > 0
      ? Math.min(...formData.medidas.map((m) => m.precio))
      : formData.precio;

  return (
    <div className="min-h-screen bg-pink-50 flex items-center justify-center p-6 font-sans">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row">
        <div className="w-full md:w-1/2 bg-pink-100 p-8 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-pink-200">
          <h2 className="text-pink-600 font-bold mb-4 uppercase tracking-wider text-sm">
            Vista Previa
          </h2>
          <div className="bg-white p-4 rounded-xl shadow-sm w-full aspect-square flex items-center justify-center overflow-hidden border-4 border-white">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-pink-300 text-center text-sm">
                <p className="text-4xl mb-2">🧸</p>
                Selecciona una imagen para previsualizar
              </div>
            )}
          </div>
          <div className="mt-4 text-center">
            <p className="text-xl font-bold text-gray-800">
              {formData.nombre || "Nombre del Producto"}
            </p>
            <p className="text-pink-500 font-semibold text-lg">
              {precioPreview ? `$${precioPreview}` : "$0.00"}
            </p>
          </div>
        </div>

        <div className="w-full md:w-1/2 p-8">
          <header className="mb-8">
            <h1 className="text-2xl font-bold text-gray-800">
              Panel de Inventario
            </h1>
            <p className="text-gray-500 text-sm">
              Agrega nuevos productos a OnlyGirlsCcs
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nombre del Producto
              </label>
              <input
                required
                name="nombre"
                type="text"
                onChange={handleChange}
                className="w-full border-gray-200 border p-2.5 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none transition-all"
                placeholder="Ej: Stitch con Cobija"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Categoría del Producto
              </label>
              <select
                name="tipo"
                value={formData.tipo}
                onChange={handleChange}
                className="w-full border-gray-200 border p-2.5 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none bg-white transition-all"
              >
                <option value="" disabled>
                  Selecciona una categoría
                </option>
                {CATEGORIAS.map((categoria) => (
                  <option key={categoria.value} value={categoria.value}>
                    {categoria.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {!tipoUsaMedidas(formData.tipo) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Precio ($)
                  </label>
                  <input
                    required
                    name="precio"
                    type="number"
                    step="0.01"
                    onChange={handleChange}
                    className="w-full border-gray-200 border p-2.5 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none"
                    placeholder="0.00"
                  />
                </div>
              )}
              <div>
                <label className="flex items-center gap-2 mt-6">
                  <input
                    name="disponible"
                    type="checkbox"
                    checked={formData.disponible}
                    onChange={handleChange}
                    className="w-5 h-5 accent-pink-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    Disponible
                  </span>
                </label>
              </div>
            </div>

            {tipoUsaMedidas(formData.tipo) && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Medidas disponibles ({unidadMedida(formData.tipo)})
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={medidaInput}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setMedidaInput(e.target.value)
                    }
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        agregarMedida();
                      }
                    }}
                    className="flex-1 border-gray-200 border p-2.5 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none"
                    placeholder={`Ej: ${
                      unidadMedida(formData.tipo) === "ML" ? "500ML" : "50CM"
                    }`}
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={medidaPrecioInput}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setMedidaPrecioInput(e.target.value)
                    }
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        agregarMedida();
                      }
                    }}
                    className="w-24 border-gray-200 border p-2.5 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none"
                    placeholder="$ Precio"
                  />
                  <button
                    type="button"
                    onClick={agregarMedida}
                    className="px-4 py-2.5 bg-pink-100 text-pink-700 rounded-lg font-medium hover:bg-pink-200 transition-colors whitespace-nowrap"
                  >
                    Agregar
                  </button>
                </div>
                {formData.medidas.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.medidas.map((m: MedidaEntry, i: number) => (
                      <span
                        key={m.medida}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-pink-100 text-pink-800 rounded-full text-sm"
                      >
                        {m.medida} - ${m.precio}
                        <button
                          type="button"
                          onClick={() => eliminarMedida(i)}
                          className="text-pink-600 hover:text-pink-900 font-bold leading-none"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Imagen del Producto
              </label>
              <input
                required
                type="file"
                accept={ACCEPTED_IMAGE_TYPES}
                onChange={handleFileChange}
                className="w-full border-gray-200 border p-2 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none text-sm file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:bg-pink-100 file:text-pink-700 file:font-medium hover:file:bg-pink-200 transition-all cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descripción
              </label>
              <textarea
                name="descripcion"
                rows={3}
                onChange={handleChange}
                className="w-full border-gray-200 border p-2.5 rounded-lg focus:ring-2 focus:ring-pink-300 outline-none"
                placeholder="Detalles del peluche..."
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 rounded-lg font-bold text-white transition-all shadow-lg ${loading ? "bg-gray-400 cursor-not-allowed" : "bg-pink-500 hover:bg-pink-600 active:scale-95"}`}
            >
              {loading ? "Subiendo y publicando..." : "Publicar Producto"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
