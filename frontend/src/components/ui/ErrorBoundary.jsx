import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Terjadi gangguan saat menampilkan panel.',
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="ios-card flex min-h-60 flex-col items-center justify-center gap-3 border border-[#FCA5A5] p-6 text-center">
          <h3 className="text-base font-semibold text-[#0F172A]">
            {this.props.title || 'Gagal menampilkan halaman'}
          </h3>
          <p className="max-w-md text-sm text-[#475569]">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-2 rounded-full bg-[#1B5E3F] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#143326]"
          >
            Muat Ulang Panel
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
