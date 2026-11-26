function Button({ title ,type= "button",disabled = false }) {
  return (
    <div className="">
      <button className="cursor-pointer h-10 min-w-20 px-4 bg-blue-700 text-white py-1.5 text-center mr-2 rounded-xl">
        {title}
      </button>
    </div>
  );
}

export default Button;
