import { Button } from '@/components/ui/button'

const TaskList = ({ tasks, onEdit, onDelete }) => (
  <div className="mt-4 space-y-3">
    {tasks.length === 0 ? <p className="text-gray-500">No tasks yet.</p> : tasks.map((task) => (
      <div key={task._id} className="flex items-center justify-between rounded-lg border bg-white p-4 shadow-sm">
        <div><h3 className="font-semibold">{task.title}</h3><p className="text-sm text-gray-600">{task.description}</p><span className="text-xs text-gray-500">{task.priority} · {task.status}</span></div>
        <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => onEdit(task)}>Edit</Button><Button type="button" variant="destructive" onClick={() => onDelete(task._id)}>Delete</Button></div>
      </div>
    ))}
  </div>
)

export default TaskList
