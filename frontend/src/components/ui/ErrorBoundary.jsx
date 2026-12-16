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
        <div className="glass-bento flex min-h-60 flex-col items-center justify-center gap-3 border border-red-500/30 p-6 text-center">
          <h3 className="text-[15.5px] font-semibold text-white">
            {this.props.title || 'Gagal menampilkan halaman'}
          </h3>
          <p className="max-w-md text-[13px] text-zinc-400">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="btn-3d-primary mt-2 px-5 py-2 text-xs font-medium"
          >
            Muat Ulang Panel
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
