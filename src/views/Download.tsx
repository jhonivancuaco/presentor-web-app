import { Download as DownloadIcon, Presentation, Apple, Monitor } from 'lucide-react';

export function Download() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <a href="/" className="flex items-center space-x-2">
              <Presentation className="h-8 w-8 text-blue-600" />
              <span className="text-2xl font-bold text-gray-900">Presentor</span>
            </a>
            <div className="flex items-center space-x-4">
              <a
                href="/login"
                className="text-gray-700 hover:text-gray-900 font-medium transition-colors"
              >
                Login
              </a>
              <a
                href="/register"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Get Started
              </a>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Download Presentor
          </h1>
          <p className="text-xl text-gray-600">
            Get the Presentor app for your platform
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-white p-8 rounded-xl shadow-md hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-center mb-6">
              <div className="bg-gray-100 p-6 rounded-2xl">
                <Monitor className="h-16 w-16 text-gray-700" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3 text-center">
              Windows
            </h3>
            <p className="text-gray-600 mb-6 text-center">
              Compatible with Windows 10 and later
            </p>
            <button className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2">
              <DownloadIcon className="h-5 w-5" />
              <span>Download for Windows</span>
            </button>
          </div>

          <div className="bg-white p-8 rounded-xl shadow-md hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-center mb-6">
              <div className="bg-gray-100 p-6 rounded-2xl">
                <Apple className="h-16 w-16 text-gray-700" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-3 text-center">
              macOS
            </h3>
            <p className="text-gray-600 mb-6 text-center">
              Compatible with macOS 11 Big Sur and later
            </p>
            <button className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2">
              <DownloadIcon className="h-5 w-5" />
              <span>Download for macOS</span>
            </button>
          </div>
        </div>

        <div className="mt-12 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-2">
            Web Version Available
          </h3>
          <p className="text-blue-800">
            You can also access Presentor directly from your browser without any downloads.
            Simply <a href="/login" className="underline font-semibold">log in</a> or{' '}
            <a href="/register" className="underline font-semibold">create an account</a> to get started.
          </p>
        </div>
      </main>

      <footer className="bg-gray-900 text-white py-12 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Presentation className="h-6 w-6" />
              <span className="text-xl font-bold">Presentor</span>
            </div>
            <div className="flex space-x-6">
              <a href="/privacy" className="hover:text-blue-400 transition-colors">
                Privacy Policy
              </a>
              <a href="/terms" className="hover:text-blue-400 transition-colors">
                Terms & Conditions
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
