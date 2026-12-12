const Card = ({ className = '', children }) => <div className={`rounded-lg border bg-white shadow-sm ${className}`}>{children}</div>
const CardHeader = ({ children }) => <div className="p-6 pb-3">{children}</div>
const CardContent = ({ children }) => <div className="p-6 pt-3">{children}</div>
const CardTitle = ({ children }) => <h2 className="text-xl font-semibold">{children}</h2>

export { Card, CardContent, CardHeader, CardTitle }
